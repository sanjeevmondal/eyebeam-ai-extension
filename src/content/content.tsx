import { loadExtensionState, syncRuntimeExtensionState } from '../shared/storage'
import { formatGeminiResponse } from '../shared/geminiPresentation'
import { normalizeLeadForBusiness } from '../shared/leadPresentation'
import type {
  BackgroundResponse,
  ExtensionState,
  GeneratePitchResult,
  LeadPayload,
  LiveCallAssistEvent,
} from '../shared/types'
import { createLeadFingerprint, findActiveLead, isTrackedVicidialField } from './leadDetection'
import { applyLiveCallAssistEvent, setOverlayActionHandlers, syncOverlayExtensionState, updateOverlay } from './overlay-main'

const LEAD_SCAN_DELAY_MS = 350
let lastFingerprint = ''
let scanTimer = 0
let isAuthenticated = false
let autoFetchEnabled = true
let leadWatchersAttached = false
let requestSequence = 0
let latestRequestId = ''

function buildRequestId(): string {
  requestSequence += 1
  return `lead-${Date.now()}-${requestSequence}`
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

async function requestPitchViaHttp(lead: LeadPayload): Promise<GeneratePitchResult> {
  const response = (await chrome.runtime.sendMessage({
    type: 'generate_pitch',
    lead,
  })) as BackgroundResponse<GeneratePitchResult>

  if (!response.ok) {
    throw new Error(response.error || 'Pitch generation failed.')
  }

  return response.result
}

function syncOverlayAuthState(
  state: Pick<ExtensionState, 'backendUrl' | 'authToken' | 'authUserId' | 'isAuthenticated' | 'generatePitchPath'>,
): void {
  isAuthenticated = state.isAuthenticated
  syncOverlayExtensionState({
    backendUrl: state.backendUrl,
    authToken: state.authToken,
    authUserId: state.authUserId,
    isAuthenticated: state.isAuthenticated,
    generatePitchPath: state.generatePitchPath,
  })
}

async function hydrateExtensionAuthState(): Promise<void> {
  const state = await syncRuntimeExtensionState()
  syncOverlayAuthState(state)
}

async function requestPitch(lead: LeadPayload): Promise<void> {
  const requestId = buildRequestId()
  latestRequestId = requestId

  updateOverlay({
    status: 'loading',
    lead,
    pitch: null,
    message: 'Lead changed. Generating a fresh AI brief...',
  })

  try {
    const result = await requestPitchViaHttp(lead)

    if (requestId !== latestRequestId) {
      return
    }

    updateOverlay({
      status: 'ready',
      lead,
      pitch: formatGeminiResponse(result.pitch),
      message: 'Pitch guidance for the active lead.',
    })
  } catch (httpError) {
    if (requestId !== latestRequestId) {
      return
    }

    updateOverlay({
      status: 'error',
      lead,
      pitch: null,
      message: getErrorMessage(httpError, 'Unable to generate the AI pitch.'),
    })
  }
}

function detectCurrentLead(): LeadPayload | null {
  const detectedLead = findActiveLead()
  return detectedLead ? normalizeLeadForBusiness(detectedLead) : null
}

async function scanForLeadChange(force = false): Promise<void> {
  if (!isAuthenticated) {
    return
  }

  const lead = detectCurrentLead()
  if (!lead) {
    updateOverlay({
      status: 'watching',
      lead: null,
      pitch: null,
      message: 'Watching the dialer page for the active lead.',
    })
    return
  }

  const fingerprint = createLeadFingerprint(lead)
  if (!force && fingerprint === lastFingerprint) {
    return
  }

  lastFingerprint = fingerprint
  await requestPitch(lead)
}

function scheduleScan(): void {
  if (!autoFetchEnabled) {
    return
  }

  window.clearTimeout(scanTimer)
  scanTimer = window.setTimeout(() => {
    void scanForLeadChange()
  }, LEAD_SCAN_DELAY_MS)
}

function attachLeadWatchers(): void {
  if (leadWatchersAttached) {
    return
  }

  if (document.body) {
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    })
  }

  document.addEventListener('input', handleVicidialFieldEvent, true)
  document.addEventListener('change', handleVicidialFieldEvent, true)
  leadWatchersAttached = true
}

function detachLeadWatchers(): void {
  if (!leadWatchersAttached) {
    return
  }

  observer.disconnect()
  document.removeEventListener('input', handleVicidialFieldEvent, true)
  document.removeEventListener('change', handleVicidialFieldEvent, true)
  leadWatchersAttached = false
}

function setAutoFetchEnabled(enabled: boolean): void {
  autoFetchEnabled = enabled

  if (enabled) {
    attachLeadWatchers()
    if (isAuthenticated) {
      scheduleScan()
    }
    return
  }

  window.clearTimeout(scanTimer)
  detachLeadWatchers()
}

function refetchCurrentLead(): void {
  if (!isAuthenticated) {
    return
  }

  void scanForLeadChange(true)
}

function handleVicidialFieldEvent(event: Event): void {
  if (isTrackedVicidialField(event.target)) {
    scheduleScan()
  }
}

function handleStorageChange(
  _changes: { [key: string]: { newValue?: unknown } },
  areaName: string,
): void {
  if (areaName !== 'local') {
    return
  }

  void loadExtensionState().then((state) => {
    syncOverlayAuthState(state)

    if (state.isAuthenticated) {
      if (autoFetchEnabled) {
        scheduleScan()
      }
      return
    }

    lastFingerprint = ''
    latestRequestId = ''
    updateOverlay({
      lead: null,
      pitch: null,
      status: 'watching',
      message: 'Watching the dialer page for the active lead.',
    })
  })
}

const observer = new MutationObserver(() => {
  scheduleScan()
})

setOverlayActionHandlers({
  onRefetchLead: refetchCurrentLead,
  onAutoFetchToggle: setAutoFetchEnabled,
})

attachLeadWatchers()
chrome.storage.onChanged.addListener(handleStorageChange)
chrome.runtime.onMessage.addListener((message: { type?: string; event?: LiveCallAssistEvent }) => {
  if (message?.type !== 'call_assist_live_event' || !message.event) {
    return undefined
  }

  applyLiveCallAssistEvent(message.event)
  return undefined
})

void hydrateExtensionAuthState().then(() => {
  if (isAuthenticated) {
    if (autoFetchEnabled) {
      scheduleScan()
    }
  }
})
