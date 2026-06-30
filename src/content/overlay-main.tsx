import { createRoot, type Root } from 'react-dom/client'
import { saveGeneratePitchPath } from '../shared/storage'
import type {
  BackgroundResponse,
  ExtensionState,
  LeadPayload,
  LiveCallAssistEvent,
  LoginResult,
  LogoutResult,
  RecorderControlResult,
  RecorderStatusSnapshot,
} from '../shared/types'
import {
  analyzeCallAssist,
  getRecorderStatus,
  pauseLiveCallAssist,
  resetCallAssistStt,
  resumeLiveCallAssist,
  startLiveCallAssist,
  stopLiveCallAssist,
} from './overlay/api'
import {
  buildCallAssistCallId,
  buildCallAssistRequest,
  buildLeadKey,
  buildLeadSnapshot,
  clamp,
} from './overlay/helpers'
import {
  INITIAL_OVERLAY_STATE,
  type OverlayDragPosition,
  type OverlayState,
} from './overlay/state'
import { OverlayApp } from './overlay/view'

let overlayState: OverlayState = { ...INITIAL_OVERLAY_STATE }

let overlayContainer: HTMLElement | null = null
let overlayRoot: Root | null = null
let refetchLeadHandler: (() => void) | null = null
let autoFetchToggleHandler: ((enabled: boolean) => void) | null = null
let overlayDragPosition: OverlayDragPosition | null = null
let activeDragFrame: HTMLElement | null = null
let activeDragPointerId: number | null = null
let dragOffsetX = 0
let dragOffsetY = 0

function ensureCaptureSessionForLead(
  lead: LeadPayload | null,
): { callId: string; leadSnapshot: LeadPayload | null } {
  if (hasActiveCallAssistCapture() && overlayState.callAssistCallId) {
    return {
      callId: overlayState.callAssistCallId,
      leadSnapshot: overlayState.callAssistLeadSnapshot ?? buildLeadSnapshot(lead),
    }
  }

  return {
    callId: buildCallAssistCallId(lead, overlayState.authUserId || overlayState.loginUserId),
    leadSnapshot: buildLeadSnapshot(lead),
  }
}

function applyCaptureStatus(
  status: OverlayState['callAssistRecordingStatus'],
  message: string,
  error = '',
): void {
  updateOverlay({
    callAssistRecordingStatus: status,
    callAssistRecordingMessage: message,
    callAssistError: error || (status === 'error' ? message : ''),
  })
}

function resetCallAssistState(resultMessage = 'Start live capture in the panel, stop when the call segment is ready, then click Analyze.'): void {
  updateOverlay({
    callAssistTranscript: '',
    callAssistTranscriptEvents: [],
    callAssistStatus: 'idle',
    callAssistError: '',
    callAssistGuidance: null,
    callAssistCallId: '',
    callAssistLeadSnapshot: null,
    callAssistRecordingStatus: 'idle',
    callAssistRecordingMessage: 'Ready to stream through the EyebeamAI desktop app.',
    callAssistResultMessage: resultMessage,
  })
}

function buildRecorderMessage(snapshot: RecorderStatusSnapshot): string {
  if (snapshot.isRecording && snapshot.isPaused) {
    return 'EyebeamAI paused the live capture session.'
  }

  if (snapshot.isRecording) {
    return `EyebeamAI is capturing live audio from ${snapshot.selectedDevice || 'the selected source'}.`
  }

  if (snapshot.sessionId) {
    return 'EyebeamAI stopped the live capture session.'
  }

  return 'Ready to stream through the EyebeamAI desktop app.'
}

function syncRecorderSnapshot(
  response: RecorderControlResult,
  leadSnapshot?: LeadPayload | null,
): RecorderStatusSnapshot {
  const snapshot = response.recording

  const nextStatus: OverlayState['callAssistRecordingStatus'] = snapshot.isRecording
    ? snapshot.isPaused
      ? 'paused'
      : 'recording'
    : snapshot.sessionId
      ? 'stopped'
      : 'idle'

  updateOverlay({
    callAssistCallId: snapshot.sessionId || overlayState.callAssistCallId,
    callAssistLeadSnapshot: leadSnapshot ?? overlayState.callAssistLeadSnapshot,
    callAssistRecordingStatus: nextStatus,
    callAssistRecordingMessage: buildRecorderMessage(snapshot),
  })
  console.info('[stt][overlay][recorder-snapshot]', {
    sessionId: snapshot.sessionId,
    isRecording: snapshot.isRecording,
    isPaused: snapshot.isPaused,
    nextStatus,
    secondsRecorded: snapshot.secondsRecorded,
    selectedDevice: snapshot.selectedDevice,
    syncedAtMs: Date.now(),
  })

  return snapshot
}

function isInteractiveTarget(target: Element): boolean {
  return Boolean(target.closest('button, input, textarea, select, a, label'))
}

function hasActiveCallAssistCapture(): boolean {
  return overlayState.callAssistRecordingStatus === 'recording' || overlayState.callAssistRecordingStatus === 'paused'
}

function cleanupOverlayDrag(): void {
  if (activeDragFrame && activeDragPointerId !== null) {
    activeDragFrame.classList.remove('dragging')
    if (activeDragFrame.hasPointerCapture(activeDragPointerId)) {
      activeDragFrame.releasePointerCapture(activeDragPointerId)
    }
    activeDragFrame.removeEventListener('pointermove', handleOverlayPointerMove)
    activeDragFrame.removeEventListener('pointerup', handleOverlayPointerUp)
    activeDragFrame.removeEventListener('pointercancel', handleOverlayPointerUp)
  }

  activeDragFrame = null
  activeDragPointerId = null
}

function ensureOverlay(): void {
  if (overlayRoot && overlayContainer) {
    return
  }

  const host = document.createElement('div')
  host.id = 'vc-dialer-ai-root'
  host.style.all = 'initial'
  document.documentElement.append(host)

  const shadowRoot = host.attachShadow({ mode: 'open' })
  overlayContainer = document.createElement('section')
  shadowRoot.append(overlayContainer)
  overlayRoot = createRoot(overlayContainer)
}

function handleOverlayPointerDown(pointerEvent: PointerEvent, frame: HTMLElement): void {
  if (!overlayState.collapsed) {
    return
  }

  const target = pointerEvent.target
  if (!(target instanceof Element) || isInteractiveTarget(target)) {
    return
  }

  const bounds = frame.getBoundingClientRect()

  activeDragFrame = frame
  activeDragPointerId = pointerEvent.pointerId
  dragOffsetX = pointerEvent.clientX - bounds.left
  dragOffsetY = pointerEvent.clientY - bounds.top
  frame.classList.add('dragging')
  frame.setPointerCapture(pointerEvent.pointerId)
  frame.addEventListener('pointermove', handleOverlayPointerMove)
  frame.addEventListener('pointerup', handleOverlayPointerUp)
  frame.addEventListener('pointercancel', handleOverlayPointerUp)
}

function handleOverlayPointerMove(pointerEvent: PointerEvent): void {
  if (activeDragPointerId !== pointerEvent.pointerId || !overlayState.collapsed || !activeDragFrame) {
    return
  }

  const maxLeft = Math.max(12, window.innerWidth - activeDragFrame.offsetWidth - 12)
  const maxTop = Math.max(12, window.innerHeight - activeDragFrame.offsetHeight - 12)

  overlayDragPosition = {
    left: clamp(pointerEvent.clientX - dragOffsetX, 12, maxLeft),
    top: clamp(pointerEvent.clientY - dragOffsetY, 12, maxTop),
  }

  activeDragFrame.style.left = `${overlayDragPosition.left}px`
  activeDragFrame.style.top = `${overlayDragPosition.top}px`
  activeDragFrame.style.right = 'auto'
}

function handleOverlayPointerUp(pointerEvent: PointerEvent): void {
  if (activeDragPointerId !== pointerEvent.pointerId) {
    return
  }

  cleanupOverlayDrag()
}

async function handleOverlayLogin(): Promise<void> {
  updateOverlay({
    authSubmitting: true,
    authError: '',
  })

  try {
    const response = (await chrome.runtime.sendMessage({
      type: 'login',
      userId: overlayState.loginUserId,
      password: overlayState.loginPassword,
    })) as BackgroundResponse<LoginResult>

    if (!response.ok) {
      throw new Error(response.error || 'Unable to sign in.')
    }

    const result = response.result

    updateOverlay({
      authSubmitting: false,
      authError: '',
      isAuthenticated: true,
      authUserId: result.userId,
      status: 'watching',
      message: 'Watching the dialer page for the active lead.',
    })
  } catch (loginError) {
    updateOverlay({
      authSubmitting: false,
      authError: loginError instanceof Error ? loginError.message : 'Unable to sign in.',
    })
  }
}

async function handleCallAssistStartRecording(): Promise<void> {
  console.info('[stt][overlay][start-request]', {
    hasLead: Boolean(overlayState.lead),
    existingSessionId: overlayState.callAssistCallId,
    requestedAtMs: Date.now(),
  })
  if (!overlayState.lead) {
    applyCaptureStatus(
      'error',
      'Waiting for an active lead before starting recording.',
      'A detected VICIdial lead is required before audio recording starts.',
    )
    return
  }

  const session = ensureCaptureSessionForLead(overlayState.lead)
  console.info('[stt][overlay][start-session]', {
    sessionId: session.callId,
    leadCompany: session.leadSnapshot?.company,
    requestedAtMs: Date.now(),
  })
  updateOverlay({
    callAssistCallId: session.callId,
    callAssistLeadSnapshot: session.leadSnapshot,
    callAssistTranscript: '',
    callAssistTranscriptEvents: [],
    callAssistStatus: 'idle',
    callAssistGuidance: null,
    callAssistError: '',
    callAssistResultMessage: 'EyebeamAI is streaming chunks to the backend. Transcript updates will appear automatically.',
  })
  applyCaptureStatus('requesting', 'Starting EyebeamAI live capture...')

  try {
    const response = await startLiveCallAssist(
      session.callId,
      session.callId,
      overlayState.authUserId || overlayState.loginUserId,
      overlayState.authToken,
    )
    const snapshot = syncRecorderSnapshot(response, session.leadSnapshot)
    if (snapshot.sessionId && snapshot.sessionId !== session.callId) {
      throw new Error('Recorder is already attached to a different session. Stop it before starting a new live call assist capture.')
    }
  } catch (error) {
    console.info('[stt][overlay][start-failed]', {
      sessionId: session.callId,
      message: error instanceof Error ? error.message : String(error),
      failedAtMs: Date.now(),
    })
    applyCaptureStatus(
      'error',
      'EyebeamAI live capture could not be started.',
      error instanceof Error
        ? error.message
        : 'Start the EyebeamAI desktop app and make sure its localhost server is available.',
    )
  }
}

async function handleCallAssistStopRecording(): Promise<void> {
  console.info('[stt][overlay][stop-request]', {
    sessionId: overlayState.callAssistCallId,
    requestedAtMs: Date.now(),
  })
  applyCaptureStatus('requesting', 'Stopping EyebeamAI live capture...')

  try {
    const response = await stopLiveCallAssist(overlayState.callAssistCallId)
    syncRecorderSnapshot(response, overlayState.callAssistLeadSnapshot ?? overlayState.lead)
    updateOverlay({
      callAssistResultMessage:
        'Live capture stopped. The live transcript collected so far is ready for analysis.',
    })
  } catch (error) {
    console.info('[stt][overlay][stop-failed]', {
      sessionId: overlayState.callAssistCallId,
      message: error instanceof Error ? error.message : String(error),
      failedAtMs: Date.now(),
    })
    applyCaptureStatus(
      'error',
      'EyebeamAI live capture could not be stopped cleanly.',
      error instanceof Error ? error.message : 'Unable to stop the desktop live capture service.',
    )
  }
}

async function handleCallAssistPauseToggle(): Promise<void> {
  console.info('[stt][overlay][pause-toggle-request]', {
    sessionId: overlayState.callAssistCallId,
    currentStatus: overlayState.callAssistRecordingStatus,
    requestedAtMs: Date.now(),
  })
  if (!overlayState.callAssistCallId) {
    applyCaptureStatus(
      'error',
      'Start a recording first so EyebeamAI can create a call assist session.',
      'A live call assist session is required before STT can be paused.',
    )
    return
  }

  const wasPaused = overlayState.callAssistRecordingStatus === 'paused'
  applyCaptureStatus(
    'requesting',
    wasPaused ? 'Resuming EyebeamAI STT...' : 'Pausing EyebeamAI STT...',
  )

  try {
    const response = wasPaused
      ? await resumeLiveCallAssist(overlayState.callAssistCallId)
      : await pauseLiveCallAssist(overlayState.callAssistCallId)
    syncRecorderSnapshot(response, overlayState.callAssistLeadSnapshot ?? overlayState.lead)
    console.info('[stt][overlay][pause-toggle-complete]', {
      sessionId: overlayState.callAssistCallId,
      wasPaused,
      completedAtMs: Date.now(),
    })
    updateOverlay({
      callAssistResultMessage: wasPaused
        ? 'STT resumed. Live transcript updates will continue as new chunks finish transcribing.'
        : 'STT paused. Recording session is still open, but no new transcript chunks will be sent.',
      })
  } catch (error) {
    console.info('[stt][overlay][pause-toggle-failed]', {
      sessionId: overlayState.callAssistCallId,
      wasPaused,
      message: error instanceof Error ? error.message : String(error),
      failedAtMs: Date.now(),
    })
    applyCaptureStatus(
      'error',
      wasPaused ? 'EyebeamAI STT could not be resumed.' : 'EyebeamAI STT could not be paused.',
      error instanceof Error ? error.message : 'Unable to reach the desktop live capture service.',
    )
  }
}

async function handleCallAssistAnalyze(): Promise<void> {
  const analysisLead = overlayState.callAssistLeadSnapshot ?? overlayState.lead
  console.info('[stt][overlay][analyze-request]', {
    sessionId: overlayState.callAssistCallId,
    recordingStatus: overlayState.callAssistRecordingStatus,
    transcriptChars: overlayState.callAssistTranscript.length,
    eventCount: overlayState.callAssistTranscriptEvents.length,
    requestedAtMs: Date.now(),
  })

  if (!analysisLead) {
    updateOverlay({
      callAssistStatus: 'error',
      callAssistError: 'A detected VICIdial lead is required before call analysis starts.',
    })
    return
  }

  if (!overlayState.callAssistCallId) {
    updateOverlay({
      callAssistStatus: 'error',
      callAssistError: 'Start a recording first so EyebeamAI can create a call assist session.',
    })
    return
  }

  try {
    if (hasActiveCallAssistCapture()) {
      applyCaptureStatus('requesting', 'Stopping EyebeamAI live capture before analysis...')
      const stopResponse = await stopLiveCallAssist(overlayState.callAssistCallId)
      syncRecorderSnapshot(stopResponse, analysisLead)
    }

    updateOverlay({
      callAssistStatus: 'analyzing',
      callAssistError: '',
      callAssistResultMessage: 'Building the client conversation summary, extracting Q&A, and asking Gemini for next-step guidance...',
    })

    const analysis = await analyzeCallAssist(buildCallAssistRequest(overlayState))
    const transcript = analysis.transcript.trim()
    console.info('[stt][overlay][analyze-response]', {
      sessionId: overlayState.callAssistCallId,
      transcriptChars: transcript.length,
      generatedAt: analysis.generatedAt,
      receivedAtMs: Date.now(),
    })

    if (!transcript) {
      throw new Error('The backend could not produce a transcript from the uploaded recording.')
    }

    updateOverlay({
      callAssistTranscript: transcript,
      callAssistStatus: 'ready',
      callAssistGuidance: analysis,
      callAssistError: '',
      callAssistResultMessage: 'Backend analysis completed. The summary, client Q&A, and discussion guidance are ready.',
    })
  } catch (error) {
    console.info('[stt][overlay][analyze-failed]', {
      sessionId: overlayState.callAssistCallId,
      message: error instanceof Error ? error.message : String(error),
      failedAtMs: Date.now(),
    })
    updateOverlay({
      callAssistStatus: 'error',
      callAssistError: error instanceof Error ? error.message : 'Unable to analyze the call.',
    })
  }
}

async function handleCallAssistReset(): Promise<void> {
  console.info('[stt][overlay][reset-request]', {
    sessionId: overlayState.callAssistCallId,
    currentStatus: overlayState.callAssistRecordingStatus,
    transcriptChars: overlayState.callAssistTranscript.length,
    requestedAtMs: Date.now(),
  })

  const sessionId = overlayState.callAssistCallId
  const shouldStopCapture = Boolean(sessionId) && hasActiveCallAssistCapture()

  if (shouldStopCapture) {
    applyCaptureStatus('requesting', 'Resetting STT and stopping EyebeamAI live capture...')
    try {
      await stopLiveCallAssist(sessionId)
    } catch (error) {
      console.info('[stt][overlay][reset-stop-failed]', {
        sessionId,
        message: error instanceof Error ? error.message : String(error),
        failedAtMs: Date.now(),
      })
      applyCaptureStatus(
        'error',
        'STT reset could not stop the live capture cleanly.',
        error instanceof Error ? error.message : 'Unable to stop the desktop live capture service.',
      )
      return
    }
  }

  try {
    await resetCallAssistStt()
  } catch (error) {
    console.info('[stt][overlay][reset-runtime-failed]', {
      sessionId,
      message: error instanceof Error ? error.message : String(error),
      failedAtMs: Date.now(),
    })
    applyCaptureStatus(
      'error',
      'STT reset could not unload the backend runtime cleanly.',
      error instanceof Error ? error.message : 'Unable to reset the backend STT runtime.',
    )
    return
  }

  resetCallAssistState('STT reset. Previous transcript and analysis were cleared.')
}

function renderOverlay(): void {
  if (!overlayRoot) {
    return
  }

  overlayRoot.render(
    <OverlayApp
      state={overlayState}
      dragPosition={overlayDragPosition}
      actions={{
        onToggleCollapsed: () => {
          updateOverlay({ collapsed: !overlayState.collapsed })
        },
        onPointerDown: handleOverlayPointerDown,
        onLogin: () => {
          void handleOverlayLogin()
        },
        onGeneratePitchPathChange: (value) => {
          void saveGeneratePitchPath(value)
          updateOverlay({
            generatePitchPath: value,
            message: `Pitch route switched to ${value}.`,
          })
        },
        onLoginUserIdChange: (value) => {
          updateOverlay({ loginUserId: value })
        },
        onLoginPasswordChange: (value) => {
          updateOverlay({ loginPassword: value })
        },
        onAutoFetchToggle: () => {
          const nextEnabled = !overlayState.autoFetchEnabled
          updateOverlay({
            autoFetchEnabled: nextEnabled,
            message: nextEnabled
              ? 'Auto-fetch resumed. Watching the dialer page for the active lead.'
              : 'Auto-fetch paused. Use Re-fetch to request the current lead manually.',
          })
          autoFetchToggleHandler?.(nextEnabled)
        },
        onRefetchLead: () => {
          refetchLeadHandler?.()
        },
        onTogglePitchAccordion: () => {
          updateOverlay({ isPitchAccordionOpen: !overlayState.isPitchAccordionOpen })
        },
        onToggleCallAssistAccordion: () => {
          updateOverlay({ isCallAssistAccordionOpen: !overlayState.isCallAssistAccordionOpen })
        },
        onCallAssistStartRecording: () => {
          void handleCallAssistStartRecording()
        },
        onCallAssistStopRecording: () => {
          void handleCallAssistStopRecording()
        },
        onCallAssistPauseToggle: () => {
          void handleCallAssistPauseToggle()
        },
        onCallAssistReset: () => {
          void handleCallAssistReset()
        },
        onCallAssistAnalyze: () => {
          void handleCallAssistAnalyze()
        },
      }}
    />,
  )
}

export async function signOutOverlay(): Promise<void> {
  if (hasActiveCallAssistCapture() && overlayState.callAssistCallId) {
    try {
      await stopLiveCallAssist(overlayState.callAssistCallId)
    } catch {
      // Ignore recorder stop failures during sign-out so auth cleanup can proceed.
    }
  }

  const response = (await chrome.runtime.sendMessage({
    type: 'logout',
  })) as BackgroundResponse<LogoutResult>
  updateOverlay({
    autoFetchEnabled: true,
    isAuthenticated: false,
    authToken: '',
    authUserId: '',
    lead: null,
    pitch: null,
    status: 'watching',
    message: 'Watching the dialer page for the active lead.',
    authError: '',
    authSubmitting: false,
    callAssistTranscript: '',
    callAssistTranscriptEvents: [],
    callAssistStatus: 'idle',
    callAssistError: '',
    callAssistGuidance: null,
    callAssistCallId: '',
    callAssistLeadSnapshot: null,
    callAssistRecordingStatus: 'idle',
    callAssistRecordingMessage: 'Ready to stream through the EyebeamAI desktop app.',
    callAssistResultMessage: response.ok
      ? 'Start live capture in the panel, stop when the call segment is ready, then click Analyze.'
      : `Signed out locally. ${response.error || 'Backend logout did not complete cleanly.'}`,
  })
}

export function applyLiveCallAssistEvent(event: LiveCallAssistEvent): void {
  if (event.type === 'session.state') {
    console.info('[live-transcript][overlay][session]', {
      sessionId: event.sessionId,
      status: event.status,
      appliedAtMs: Date.now(),
    })
    if (event.status === 'recording') {
      updateOverlay({
        callAssistCallId: event.sessionId || overlayState.callAssistCallId,
        callAssistRecordingStatus: 'recording',
        callAssistRecordingMessage: 'EyebeamAI is recording and streaming audio live.',
        callAssistError: '',
        callAssistResultMessage: 'Live transcript will appear automatically as backend chunks finish transcribing.',
      })
      return
    }

    if (event.status === 'paused') {
      updateOverlay({
        callAssistCallId: event.sessionId || overlayState.callAssistCallId,
        callAssistRecordingStatus: 'paused',
        callAssistRecordingMessage: 'EyebeamAI STT is paused.',
        callAssistError: '',
        callAssistResultMessage: 'STT paused. Resume when you want live transcript updates to continue.',
      })
      return
    }

    if (event.status === 'stopped') {
      updateOverlay({
        callAssistRecordingStatus: overlayState.callAssistCallId ? 'stopped' : 'idle',
        callAssistRecordingMessage: overlayState.callAssistCallId
          ? 'EyebeamAI stopped. The live transcript is complete for this session.'
          : 'EyebeamAI stopped.',
      })
    }
    return
  }

  if (event.type === 'transcript.final') {
    const transcriptText = (event.text || '').trim()
    console.info('[live-transcript][overlay][transcript]', {
      sessionId: event.sessionId,
      sequence: event.sequence,
      role: event.role,
      textLength: transcriptText.length,
      fullTextLength: (event.fullText || event.text || '').length,
      appliedAtMs: Date.now(),
    })
    updateOverlay({
      callAssistCallId: event.sessionId || overlayState.callAssistCallId,
      callAssistTranscript: event.fullText || event.text,
      callAssistTranscriptEvents: transcriptText
        ? [
            ...overlayState.callAssistTranscriptEvents,
            {
              role: event.role || 'mixed',
              text: transcriptText,
              receivedAtMs: Date.now(),
            },
          ]
        : overlayState.callAssistTranscriptEvents,
      callAssistStatus: 'ready',
      callAssistError: '',
      callAssistResultMessage: 'Live transcript is updating from backend faster-whisper.',
    })
    return
  }

  console.info('[live-transcript][overlay][error]', {
    sessionId: event.sessionId,
    code: event.code,
    message: event.message,
    appliedAtMs: Date.now(),
  })
  updateOverlay({
    callAssistStatus: 'error',
    callAssistError: event.message,
    callAssistResultMessage: event.message,
    callAssistRecordingStatus:
      overlayState.callAssistRecordingStatus === 'requesting' ? 'error' : overlayState.callAssistRecordingStatus,
  })
}

void getRecorderStatus()
  .then((response) => {
    syncRecorderSnapshot(response)
  })
  .catch(() => {
    // Ignore startup recorder checks when the local desktop app is not running yet.
  })

export function setOverlayActionHandlers(handlers: {
  onRefetchLead?: (() => void) | null
  onAutoFetchToggle?: ((enabled: boolean) => void) | null
}): void {
  refetchLeadHandler = handlers.onRefetchLead ?? null
  autoFetchToggleHandler = handlers.onAutoFetchToggle ?? null
}

export function updateOverlay(nextState: Partial<OverlayState>): void {
  const wasCollapsed = overlayState.collapsed
  const leadChanged =
    Object.prototype.hasOwnProperty.call(nextState, 'lead') &&
    buildLeadKey((nextState.lead as LeadPayload | null | undefined) ?? null) !== buildLeadKey(overlayState.lead)

  overlayState = {
    ...overlayState,
    ...(leadChanged
      ? {
          callAssistTranscript: '',
          callAssistTranscriptEvents: [],
          callAssistStatus: 'idle' as const,
          callAssistError: '',
          callAssistGuidance: null,
          callAssistResultMessage:
            overlayState.callAssistCallId || hasActiveCallAssistCapture()
              ? 'Lead changed. The current EyebeamAI recording session is still attached to the earlier lead until you start a new one.'
              : 'Start live capture in the panel, stop when the call segment is ready, then click Analyze.',
        }
      : {}),
    ...nextState,
  }

  if (wasCollapsed && !overlayState.collapsed) {
    cleanupOverlayDrag()
  }

  if (!overlayRoot && (overlayState.lead || !overlayState.isAuthenticated)) {
    ensureOverlay()
  }

  renderOverlay()
}

export function syncOverlayExtensionState(
  state: Pick<ExtensionState, 'backendUrl' | 'authToken' | 'authUserId' | 'isAuthenticated' | 'generatePitchPath'>,
): void {
  updateOverlay({
    backendUrl: state.backendUrl,
    authToken: state.authToken,
    authUserId: state.authUserId,
    isAuthenticated: state.isAuthenticated,
    generatePitchPath: state.generatePitchPath,
  })
}
