import type {
  BackgroundMessage,
  BackgroundResponse,
  CallAssistAnalyzeRequest,
  CallAssistAnalyzeResult,
  GeneratePitchResult,
  HealthResult,
  LeadPayload,
  LiveCallAssistEvent,
  LiveCallAssistSessionStateEvent,
  LogoutResult,
  LoginResult,
  ChunkingControlResult,
  SttResetResult,
  TabCaptureStateResult,
} from './shared/types'
import { fetchBackendJson } from './shared/backend'
import { DEFAULT_EYEBEAM_WS_URL, DEFAULT_RECORDER_CONTROL_BASE_URL } from './shared/constants'
import { formatGeminiResponse } from './shared/geminiPresentation'
import { buildPitchLeadPayload } from './shared/leadPresentation'
import {
  clearAuthSession,
  getStoredAuthToken,
  getStoredBackendUrl,
  getStoredGeneratePitchPath,
  saveAuthSession,
  syncRuntimeExtensionState,
  updateExtensionState,
} from './shared/storage'

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

const RECORDER_CONTROL_BASE_URL = DEFAULT_RECORDER_CONTROL_BASE_URL
const EYEBEAM_CONTROL_WS_URL = DEFAULT_EYEBEAM_WS_URL

type RecorderSnapshotWire = Partial<ChunkingControlResult['chunking']> & {
  isRecording?: boolean
  ischunking?: boolean
  secondsRecorded?: number
  secondschunked?: number
}

type RecorderControlWire = {
  ok?: boolean
  message?: string
  recording?: RecorderSnapshotWire
  chunking?: RecorderSnapshotWire
}

function normalizeRecorderControlResult(payload: RecorderControlWire): ChunkingControlResult {
  const snapshot = payload.recording ?? payload.chunking ?? {}

  return {
    ok: payload.ok ?? true,
    message: payload.message || 'EyebeamAI live control request completed.',
    chunking: {
      isChunking: snapshot.isChunking ?? snapshot.isRecording ?? snapshot.ischunking ?? false,
      isPaused: snapshot.isPaused ?? false,
      sessionId: snapshot.sessionId ?? '',
      secondsChunked: snapshot.secondsChunked ?? snapshot.secondsRecorded ?? snapshot.secondschunked ?? 0,
      selectedDevice: snapshot.selectedDevice ?? '',
      availableDevices: snapshot.availableDevices ?? [],
      serverUrl: snapshot.serverUrl ?? null,
      serverError: snapshot.serverError ?? null,
    },
  }
}

async function fetchRecorderJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${RECORDER_CONTROL_BASE_URL}${path}`, init)
  const contentType = response.headers.get('content-type') ?? ''

  if (!response.ok) {
    let message = `EyebeamAI recorder request failed with ${response.status}`
    if (contentType.includes('application/json')) {
      const payload = (await response.json()) as { error?: string }
      if (payload.error) {
        message = payload.error
      }
    } else {
      const text = (await response.text()).trim()
      if (text) {
        message = text
      }
    }

    throw new Error(message)
  }

  const payload = (await response.json()) as T
  if (path === '/status') {
    return normalizeRecorderControlResult(payload as RecorderControlWire) as T
  }
  return payload
}

async function getRecorderStatus(): Promise<ChunkingControlResult> {
  return fetchRecorderJson<ChunkingControlResult>('/status')
}

function buildBackendSessionWebSocketUrlWithToken(
  backendUrl: string,
  sessionId: string,
  authToken: string,
): string {
  const url = new URL(backendUrl)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.pathname = `/api/call-assist/ws/session/${encodeURIComponent(sessionId)}`
  url.search = new URLSearchParams({ token: authToken }).toString()
  return url.toString()
}

function buildBackendIngestWebSocketUrl(backendUrl: string): string {
  const url = new URL(backendUrl)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.pathname = '/api/call-assist/ws/ingest'
  url.search = ''
  return url.toString()
}

function relayLiveCallAssistEvent(tabId: number | null, event: LiveCallAssistEvent): void {
  relayMessageToTab(tabId, {
    type: 'call_assist_live_event',
    event,
  })
}

let activeLiveTranscriptSocket: WebSocket | null = null
let activeLiveTranscriptSessionId = ''
let isClosingLiveTranscriptIntentionally = false

function closeLiveTranscriptSubscription(): void {
  const socket = activeLiveTranscriptSocket
  isClosingLiveTranscriptIntentionally = true
  activeLiveTranscriptSocket = null
  activeLiveTranscriptSessionId = ''
  socket?.close()
}

async function openLiveTranscriptSubscription(sessionId: string, tabId: number): Promise<void> {
  closeLiveTranscriptSubscription()
  const backendUrl = await getStoredBackendUrl()
  const authToken = await getStoredAuthToken()
  if (!authToken) {
    throw new Error('Please sign in before subscribing to the live transcript stream.')
  }
  const wsUrl = buildBackendSessionWebSocketUrlWithToken(backendUrl, sessionId, authToken)

  await new Promise<void>((resolve, reject) => {
    const socket = new WebSocket(wsUrl)
    let settled = false
    const timeoutId = setTimeout(() => {
      if (settled) {
        return
      }
      settled = true
      socket.close()
      reject(new Error('Timed out while subscribing to the live transcript stream.'))
    }, 10000)

    socket.onopen = () => {
      if (settled) {
        return
      }
      settled = true
      clearTimeout(timeoutId)
      isClosingLiveTranscriptIntentionally = false
      activeLiveTranscriptSocket = socket
      activeLiveTranscriptSessionId = sessionId
      resolve()
    }

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(String(event.data)) as LiveCallAssistEvent
        const receivedAtMs = Date.now()
        if (payload.type === 'transcript.final') {
          console.info('[live-transcript][background][received]', {
            sessionId: payload.sessionId,
            sequence: payload.sequence,
            role: payload.role,
            textLength: payload.text?.length ?? 0,
            fullTextLength: payload.fullText?.length ?? 0,
            receivedAtMs,
          })
        } else if (payload.type === 'session.state') {
          console.info('[live-transcript][background][session]', {
            sessionId: payload.sessionId,
            status: payload.status,
            receivedAtMs,
          })
        } else {
          console.info('[live-transcript][background][error]', {
            sessionId: payload.sessionId,
            code: payload.code,
            message: payload.message,
            receivedAtMs,
          })
        }
        relayLiveCallAssistEvent(tabId, payload)
        if (payload.type === 'session.state' && payload.sessionId === sessionId && payload.status === 'stopped') {
          if (activeLiveTranscriptSocket === socket) {
            activeLiveTranscriptSocket = null
            activeLiveTranscriptSessionId = ''
          }
          isClosingLiveTranscriptIntentionally = true
          socket.close()
        }
      } catch (error) {
        relayLiveCallAssistEvent(tabId, {
          type: 'session.error',
          sessionId,
          code: 'LIVE_EVENT_PARSE_FAILED',
          message: getErrorMessage(error, 'Unable to parse a live transcript event.'),
        })
      }
    }

    socket.onerror = () => {
      if (settled) {
        relayLiveCallAssistEvent(tabId, {
          type: 'session.error',
          sessionId,
          code: 'LIVE_SOCKET_ERROR',
          message: 'The live transcript websocket encountered an error.',
        })
        return
      }
      settled = true
      clearTimeout(timeoutId)
      reject(new Error('Unable to connect to the live transcript websocket.'))
    }

    socket.onclose = () => {
      const shouldStopEyebeam =
        activeLiveTranscriptSocket === socket &&
        !isClosingLiveTranscriptIntentionally &&
        activeLiveTranscriptSessionId === sessionId

      if (!settled) {
        settled = true
        clearTimeout(timeoutId)
        reject(new Error('The live transcript websocket closed before it was ready.'))
      }
      if (activeLiveTranscriptSocket === socket) {
        activeLiveTranscriptSocket = null
        activeLiveTranscriptSessionId = ''
      }

      if (shouldStopEyebeam) {
        void stopLiveCallAssist(sessionId)
          .catch((error: unknown) => {
            relayLiveCallAssistEvent(tabId, {
              type: 'session.error',
              sessionId,
              code: 'LIVE_SOCKET_STOP_FAILED',
              message: getErrorMessage(error, 'The browser disconnected, but EyebeamAI could not be stopped cleanly.'),
            })
          })
          .finally(() => {
            isClosingLiveTranscriptIntentionally = false
          })
        return
      }

      isClosingLiveTranscriptIntentionally = false
    }
  })
}

async function sendEyebeamLiveControlMessage(payload: Record<string, unknown>): Promise<ChunkingControlResult> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(EYEBEAM_CONTROL_WS_URL)
    let settled = false
    const timeoutId = setTimeout(() => {
      if (settled) {
        return
      }
      settled = true
      socket.close()
      reject(new Error('Timed out while talking to the EyebeamAI live control websocket.'))
    }, 10000)

    socket.onopen = () => {
      socket.send(JSON.stringify(payload))
    }

    socket.onmessage = (event) => {
      if (settled) {
        return
      }
      settled = true
      clearTimeout(timeoutId)
      socket.close()

      try {
        const message = JSON.parse(String(event.data)) as {
          type?: string
          ok?: boolean
          message?: string
          chunking?: ChunkingControlResult['chunking']
          code?: string
        }
        if (message.type === 'session.error') {
          reject(new Error(message.message || message.code || 'EyebeamAI live control failed.'))
          return
        }
        resolve(normalizeRecorderControlResult(message as RecorderControlWire))
      } catch (error) {
        reject(new Error(getErrorMessage(error, 'Unable to parse EyebeamAI live control response.')))
      }
    }

    socket.onerror = () => {
      if (settled) {
        return
      }
      settled = true
      clearTimeout(timeoutId)
      reject(new Error('Unable to reach the EyebeamAI live control websocket.'))
    }

    socket.onclose = () => {
      if (settled) {
        return
      }
      settled = true
      clearTimeout(timeoutId)
      reject(new Error('The EyebeamAI live control websocket closed unexpectedly.'))
    }
  })
}

async function startLiveCallAssist(
  sessionId: string,
  callId: string,
  agentId: string,
  authToken: string,
  tabId: number,
): Promise<ChunkingControlResult> {
  const backendUrl = await getStoredBackendUrl()
  const result = await sendEyebeamLiveControlMessage({
    type: 'session.start',
    sessionId,
    callId,
    agentId,
    authToken,
    backendWsUrl: buildBackendIngestWebSocketUrl(backendUrl),
  })

  try {
    await openLiveTranscriptSubscription(sessionId, tabId)
  } catch (error) {
    const warning = getErrorMessage(error, 'Live transcript subscription failed.')
    relayLiveCallAssistEvent(tabId, {
      type: 'session.error',
      sessionId,
      code: 'LIVE_SUBSCRIBE_FAILED',
      message: warning,
    })
    result.message = `${result.message} ${warning}`.trim()
  }

  return result
}

async function stopLiveCallAssist(sessionId: string): Promise<ChunkingControlResult> {
  if (activeLiveTranscriptSessionId === sessionId) {
    closeLiveTranscriptSubscription()
  }

  const [recorderResult] = await Promise.allSettled([
    sendEyebeamLiveControlMessage({
      type: 'session.stop',
      sessionId,
    }),
    closeBackendLiveSession(sessionId),
  ])

  if (recorderResult.status === 'fulfilled') {
    return recorderResult.value
  }

  throw recorderResult.reason
}

async function syncBackendLiveSessionState(
  sessionId: string,
  status: 'recording' | 'paused',
): Promise<LiveCallAssistSessionStateEvent> {
  const backendUrl = await getStoredBackendUrl()
  const authToken = await getStoredAuthToken()
  if (!authToken) {
    throw new Error('Please sign in before changing the live session state.')
  }

  return fetchBackendJson<LiveCallAssistSessionStateEvent>(
    backendUrl,
    `/api/call-assist/session/${encodeURIComponent(sessionId)}/state`,
    {
      method: 'POST',
      body: JSON.stringify({ status }),
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    },
  )
}

async function closeBackendLiveSession(sessionId: string): Promise<LiveCallAssistSessionStateEvent> {
  const backendUrl = await getStoredBackendUrl()
  const authToken = await getStoredAuthToken()
  if (!authToken) {
    throw new Error('Please sign in before closing the live session.')
  }

  return fetchBackendJson<LiveCallAssistSessionStateEvent>(
    backendUrl,
    `/api/call-assist/session/${encodeURIComponent(sessionId)}/close`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    },
  )
}

async function pauseLiveCallAssist(sessionId: string): Promise<ChunkingControlResult> {
  const [recorderResult] = await Promise.all([
    sendEyebeamLiveControlMessage({
      type: 'session.pause',
      sessionId,
    }),
    syncBackendLiveSessionState(sessionId, 'paused'),
  ])
  return recorderResult
}

async function resumeLiveCallAssist(sessionId: string): Promise<ChunkingControlResult> {
  const [recorderResult] = await Promise.all([
    sendEyebeamLiveControlMessage({
      type: 'session.resume',
      sessionId,
    }),
    syncBackendLiveSessionState(sessionId, 'recording'),
  ])
  return recorderResult
}

async function generatePitch(lead: LeadPayload) {
  const backendUrl = await getStoredBackendUrl()
  const authToken = await getStoredAuthToken()
  const generatePitchPath = await getStoredGeneratePitchPath()

  if (!authToken) {
    throw new Error('Please sign in from the extension popup first.')
  }

  const result = await fetchBackendJson<GeneratePitchResult>(backendUrl, generatePitchPath, {
    method: 'POST',
    body: JSON.stringify(buildPitchLeadPayload(lead)),
    headers: {
      Authorization: `Bearer ${authToken}`,
    },
  })

  await updateExtensionState({
    currentLead: lead,
    lastPitch: formatGeminiResponse(result.pitch),
    lastGeminiResponse: result.pitch,
    lastError: '',
    lastUpdatedAt: result.generatedAt,
  })

  return result
}

async function analyzeCallAssist(payload: CallAssistAnalyzeRequest) {
  const backendUrl = await getStoredBackendUrl()
  const authToken = await getStoredAuthToken()

  if (!authToken) {
    throw new Error('Please sign in from the extension popup first.')
  }

  return fetchBackendJson<CallAssistAnalyzeResult>(backendUrl, '/api/call-assist/analyze', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: {
      Authorization: `Bearer ${authToken}`,
    },
  })
}

async function checkHealth() {
  const backendUrl = await getStoredBackendUrl()
  return fetchBackendJson<HealthResult>(backendUrl, '/health')
}

async function loginToBackend(userId: string, password: string) {
  const backendUrl = await getStoredBackendUrl()
  const result = await fetchBackendJson<LoginResult>(backendUrl, '/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      userId,
      password,
    }),
  })

  await saveAuthSession(result.token, result.userId)
  return result
}

async function logoutFromBackend() {
  const backendUrl = await getStoredBackendUrl()
  const authToken = await getStoredAuthToken()
  if (!authToken) {
    await clearAuthSession()
    return { success: true, message: 'Already signed out.' } satisfies LogoutResult
  }

  try {
    const result = await fetchBackendJson<LogoutResult>(backendUrl, '/api/auth/logout', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    })
    return result
  } finally {
    await clearAuthSession()
  }
}

async function resetBackendStt() {
  const backendUrl = await getStoredBackendUrl()
  const authToken = await getStoredAuthToken()
  if (!authToken) {
    throw new Error('Please sign in before resetting the STT runtime.')
  }

  return fetchBackendJson<SttResetResult>(backendUrl, '/api/call-assist/stt/reset', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${authToken}`,
    },
  })
}

async function initializeExtensionState() {
  await syncRuntimeExtensionState()
}

function sendSuccess<T>(sendResponse: (value: BackgroundResponse<T>) => void, result: T) {
  sendResponse({ ok: true, result })
}

function sendFailure<T>(
  sendResponse: (value: BackgroundResponse<T>) => void,
  error: unknown,
  fallback: string,
) {
  sendResponse({ ok: false, error: getErrorMessage(error, fallback) })
}

type CaptureStatus = TabCaptureStateResult['status']
type ServiceWorkerSender = {
  tab?: {
    id?: number
  }
}

type OffscreenBackgroundMessage =
  | { target: 'background'; type: 'offscreen-recording-started'; tabId: number | null }
  | { target: 'background'; type: 'offscreen-recording-flushed'; tabId: number | null }
  | { target: 'background'; type: 'offscreen-recording-stopped'; tabId: number | null }
  | { target: 'background'; type: 'offscreen-recording-error'; tabId: number | null; error: string }
  | {
    target: 'background'
    type: 'offscreen-recording-chunk'
    tabId: number | null
    sequence: number
    startedAtMs: number
    endedAtMs: number
    mimeType: string
    base64Audio: string
    byteLength: number
  }

interface InternalCaptureState {
  status: CaptureStatus
  tabId: number | null
  error: string
}

interface PendingCaptureSignal {
  reject: (reason?: unknown) => void
  resolve: (value: TabCaptureStateResult) => void
  timeoutId: number
}

const OFFSCREEN_DOCUMENT_PATH = 'offscreen.html'
const CAPTURE_CHUNK_MS = 10000
const CAPTURE_TIMEOUT_MS = 10000

let tabCaptureState: InternalCaptureState = {
  status: 'idle',
  tabId: null,
  error: '',
}
let pendingCaptureStart: PendingCaptureSignal | null = null
let pendingCaptureStop: PendingCaptureSignal | null = null
let pendingCaptureFlush: PendingCaptureSignal | null = null

function buildCaptureStateResult(): TabCaptureStateResult {
  return {
    success: true,
    status: tabCaptureState.status,
    tabId: tabCaptureState.tabId,
    error: tabCaptureState.error,
  }
}

function setCaptureState(status: CaptureStatus, tabId: number | null, error = ''): void {
  tabCaptureState = {
    status,
    tabId,
    error,
  }
}

async function ensureOffscreenDocument(): Promise<void> {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH)],
  })

  if (contexts.length > 0) {
    return
  }

  await chrome.offscreen.createDocument({
    url: OFFSCREEN_DOCUMENT_PATH,
    reasons: ['USER_MEDIA'],
    justification: 'Record tab audio for VICIdial call assist.',
  })
}

async function resolveTargetTabId(sender: ServiceWorkerSender): Promise<number> {
  if (typeof sender?.tab?.id === 'number') {
    return sender.tab.id
  }

  const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
  const activeTabId = tabs[0]?.id
  if (typeof activeTabId !== 'number') {
    throw new Error('No active tab is available for capture.')
  }

  return activeTabId
}

function relayMessageToTab(tabId: number | null, message: Record<string, unknown>): void {
  if (typeof tabId !== 'number') {
    return
  }

  chrome.tabs.sendMessage(tabId, message, () => {
    void chrome.runtime.lastError
  })
}

function relayCaptureStatus(tabId: number | null, status: CaptureStatus, message: string, error = ''): void {
  relayMessageToTab(tabId, {
    type: 'call_assist_capture_status',
    status,
    message,
    error,
  })
}

function createPendingSignal(kind: 'start' | 'stop' | 'flush'): Promise<TabCaptureStateResult> {
  return new Promise((resolve, reject) => {
    const signal = {
      resolve,
      reject,
      timeoutId: 0,
    }

    signal.timeoutId = setTimeout(() => {
      finalizePendingSignal(kind, 'reject', new Error(`Timed out while waiting for capture ${kind}.`))
    }, CAPTURE_TIMEOUT_MS)

    if (kind === 'start') {
      pendingCaptureStart = signal
      return
    }

    if (kind === 'stop') {
      pendingCaptureStop = signal
      return
    }

    pendingCaptureFlush = signal
  })
}

function finalizePendingSignal(
  kind: 'start' | 'stop' | 'flush',
  resolver: 'resolve' | 'reject',
  value: TabCaptureStateResult | Error,
): void {
  const signal =
    kind === 'start' ? pendingCaptureStart : kind === 'stop' ? pendingCaptureStop : pendingCaptureFlush
  if (!signal) {
    return
  }

  clearTimeout(signal.timeoutId)
  if (resolver === 'resolve') {
    signal.resolve(value as TabCaptureStateResult)
  } else {
    signal.reject(value)
  }

  if (kind === 'start') {
    pendingCaptureStart = null
    return
  }

  if (kind === 'stop') {
    pendingCaptureStop = null
    return
  }

  pendingCaptureFlush = null
}

async function startTabCaptureForSender(sender: ServiceWorkerSender): Promise<TabCaptureStateResult> {
  const tabId = await resolveTargetTabId(sender)

  if (tabCaptureState.status === 'recording' && tabCaptureState.tabId === tabId) {
    return buildCaptureStateResult()
  }

  if (tabCaptureState.status === 'recording' && tabCaptureState.tabId !== tabId) {
    await stopTabCapture()
  }

  setCaptureState('starting', tabId, '')
  relayCaptureStatus(tabId, 'starting', 'Starting tab capture without the browser share chooser...')
  await ensureOffscreenDocument()
  const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId })
  const pending = createPendingSignal('start')
  chrome.runtime.sendMessage({
    target: 'offscreen',
    type: 'start-recording',
    data: {
      tabId,
      streamId,
      timesliceMs: CAPTURE_CHUNK_MS,
    },
  })
  return pending
}

async function stopTabCapture(): Promise<TabCaptureStateResult> {
  if (tabCaptureState.status === 'idle') {
    return buildCaptureStateResult()
  }

  setCaptureState('stopping', tabCaptureState.tabId, '')
  relayCaptureStatus(tabCaptureState.tabId, 'stopping', 'Stopping tab capture...')
  const pending = createPendingSignal('stop')
  chrome.runtime.sendMessage({
    target: 'offscreen',
    type: 'stop-recording',
  })
  return pending
}

async function flushTabCapture(): Promise<TabCaptureStateResult> {
  if (tabCaptureState.status !== 'recording') {
    return buildCaptureStateResult()
  }

  const pending = createPendingSignal('flush')
  chrome.runtime.sendMessage({
    target: 'offscreen',
    type: 'flush-recording',
  })
  return pending
}

function handleOffscreenCaptureMessage(message: OffscreenBackgroundMessage): void {
  if (message.type === 'offscreen-recording-started') {
    setCaptureState('recording', message.tabId ?? null, '')
    relayCaptureStatus(message.tabId ?? null, 'recording', 'Tab capture is active. Audio is buffering locally.')
    finalizePendingSignal('start', 'resolve', buildCaptureStateResult())
    return
  }

  if (message.type === 'offscreen-recording-flushed') {
    finalizePendingSignal('flush', 'resolve', buildCaptureStateResult())
    return
  }

  if (message.type === 'offscreen-recording-stopped') {
    relayCaptureStatus(message.tabId ?? tabCaptureState.tabId, 'idle', 'Tab capture stopped.')
    setCaptureState('idle', null, '')
    finalizePendingSignal('stop', 'resolve', buildCaptureStateResult())
    return
  }

  if (message.type === 'offscreen-recording-error') {
    const errorMessage = getErrorMessage(message.error, 'Tab capture failed.')
    setCaptureState('error', message.tabId ?? tabCaptureState.tabId, errorMessage)
    relayCaptureStatus(message.tabId ?? tabCaptureState.tabId, 'error', 'Tab capture failed.', errorMessage)
    finalizePendingSignal('start', 'reject', new Error(errorMessage))
    finalizePendingSignal('stop', 'reject', new Error(errorMessage))
    finalizePendingSignal('flush', 'reject', new Error(errorMessage))
    return
  }

  if (message.type === 'offscreen-recording-chunk') {
    relayMessageToTab(message.tabId ?? tabCaptureState.tabId, {
      type: 'call_assist_capture_chunk',
      sequence: message.sequence,
      startedAtMs: message.startedAtMs,
      endedAtMs: message.endedAtMs,
      mimeType: message.mimeType,
      base64Audio: message.base64Audio,
      byteLength: message.byteLength,
    })
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await initializeExtensionState()
})

chrome.runtime.onStartup.addListener(async () => {
  await initializeExtensionState()
})

void initializeExtensionState()

chrome.runtime.onMessage.addListener(
  (
    message: BackgroundMessage | OffscreenBackgroundMessage,
    sender: ServiceWorkerSender,
    sendResponse: (
      value:
        | BackgroundResponse<GeneratePitchResult>
        | BackgroundResponse<CallAssistAnalyzeResult>
        | BackgroundResponse<HealthResult>
        | BackgroundResponse<LoginResult>
        | BackgroundResponse<LogoutResult>
        | BackgroundResponse<ChunkingControlResult>
        | BackgroundResponse<TabCaptureStateResult>
    ) => void,
  ) => {
    if ('target' in message && message.target === 'background') {
      handleOffscreenCaptureMessage(message)
      return undefined
    }

    if (message.type === 'generate_pitch') {
      void generatePitch(message.lead)
        .then((result) => sendSuccess(sendResponse, result))
        .catch(async (error: unknown) => {
          const errorMessage = getErrorMessage(error, 'Unable to generate pitch.')

          if (errorMessage === 'Invalid or expired authorization token.') {
            await clearAuthSession()
          }

          await updateExtensionState({
            currentLead: message.lead,
            lastError: errorMessage,
          })

          sendResponse({ ok: false, error: errorMessage })
        })

      return true
    }

    if (message.type === 'analyze_call_assist') {
      void analyzeCallAssist(message.payload)
        .then((result) => sendSuccess(sendResponse, result))
        .catch((error: unknown) => sendFailure(sendResponse, error, 'Unable to analyze the call.'))

      return true
    }

    if (message.type === 'get_recorder_status') {
      void getRecorderStatus()
        .then((result) => sendSuccess(sendResponse, result))
        .catch((error: unknown) => sendFailure(sendResponse, error, 'Unable to reach the EyebeamAI recorder.'))

      return true
    }

    if (message.type === 'start_live_call_assist') {
      void resolveTargetTabId(sender)
        .then((tabId) => startLiveCallAssist(
          message.sessionId,
          message.callId,
          message.agentId,
          message.authToken,
          tabId,
        ))
        .then((result) => sendSuccess(sendResponse, result))
        .catch((error: unknown) => sendFailure(sendResponse, error, 'Unable to start live call assist.'))

      return true
    }

    if (message.type === 'stop_live_call_assist') {
      void stopLiveCallAssist(message.sessionId)
        .then((result) => sendSuccess(sendResponse, result))
        .catch((error: unknown) => sendFailure(sendResponse, error, 'Unable to stop live call assist.'))

      return true
    }

    if (message.type === 'pause_live_call_assist') {
      void pauseLiveCallAssist(message.sessionId)
        .then((result) => sendSuccess(sendResponse, result))
        .catch((error: unknown) => sendFailure(sendResponse, error, 'Unable to pause live call assist.'))

      return true
    }

    if (message.type === 'resume_live_call_assist') {
      void resumeLiveCallAssist(message.sessionId)
        .then((result) => sendSuccess(sendResponse, result))
        .catch((error: unknown) => sendFailure(sendResponse, error, 'Unable to resume live call assist.'))

      return true
    }

    if (message.type === 'reset_call_assist_stt') {
      void resetBackendStt()
        .then((result) => sendSuccess(sendResponse, result))
        .catch((error: unknown) => sendFailure(sendResponse, error, 'Unable to reset the STT runtime.'))

      return true
    }

    if (message.type === 'start_tab_capture') {
      void startTabCaptureForSender(sender)
        .then((result) => sendSuccess(sendResponse, result))
        .catch((error: unknown) => sendFailure(sendResponse, error, 'Unable to start tab capture.'))

      return true
    }

    if (message.type === 'stop_tab_capture') {
      void stopTabCapture()
        .then((result) => sendSuccess(sendResponse, result))
        .catch((error: unknown) => sendFailure(sendResponse, error, 'Unable to stop tab capture.'))

      return true
    }

    if (message.type === 'flush_tab_capture') {
      void flushTabCapture()
        .then((result) => sendSuccess(sendResponse, result))
        .catch((error: unknown) => sendFailure(sendResponse, error, 'Unable to flush tab capture.'))

      return true
    }

    if (message.type === 'get_tab_capture_state') {
      sendSuccess(sendResponse, buildCaptureStateResult())
      return false
    }

    if (message.type === 'login') {
      void loginToBackend(message.userId, message.password)
        .then((result) => sendSuccess(sendResponse, result))
        .catch((error: unknown) => sendFailure(sendResponse, error, 'Unable to sign in.'))

      return true
    }

    if (message.type === 'logout') {
      void logoutFromBackend()
        .then((result) => sendSuccess(sendResponse, result))
        .catch((error: unknown) => sendFailure(sendResponse, error, 'Unable to sign out.'))

      return true
    }

    if (message.type === 'check_health') {
      void checkHealth()
        .then((result) => sendSuccess(sendResponse, result))
        .catch((error: unknown) => sendFailure(sendResponse, error, 'Unable to reach backend.'))

      return true
    }

    return undefined
  },
)
