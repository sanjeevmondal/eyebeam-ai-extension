import type {
  CallAssistAnalyzeRequest,
  BackgroundResponse,
  CallAssistAnalyzeResult,
  ChunkingControlResult,
  SttResetResult,
} from '../../shared/types'

async function sendBackgroundMessage<T>(
  message: { [key: string]: unknown },
  fallback: string,
): Promise<T> {
  const response = (await chrome.runtime.sendMessage(message)) as BackgroundResponse<T>
  if (!response.ok) {
    throw new Error(response.error || fallback)
  }

  return response.result
}

export async function analyzeCallAssist(payload: CallAssistAnalyzeRequest): Promise<CallAssistAnalyzeResult> {
  return sendBackgroundMessage<CallAssistAnalyzeResult>(
    {
      type: 'analyze_call_assist',
      payload,
    },
    'Unable to analyze the call transcript.',
  )
}

export async function getCaptureStatus(): Promise<ChunkingControlResult> {
  return sendBackgroundMessage<ChunkingControlResult>(
    { type: 'get_capture_status' },
    'Unable to reach the EyebeamAI chunking service.',
  )
}

export async function startLiveCallAssist(
  sessionId: string,
  callId: string,
  agentId: string,
  authToken: string,
): Promise<ChunkingControlResult> {
  return sendBackgroundMessage<ChunkingControlResult>(
    {
      type: 'start_live_call_assist',
      sessionId,
      callId,
      agentId,
      authToken,
    },
    'Unable to start the live EyebeamAI call assist session.',
  )
}

export async function stopLiveCallAssist(sessionId: string): Promise<ChunkingControlResult> {
  return sendBackgroundMessage<ChunkingControlResult>(
    { type: 'stop_live_call_assist', sessionId },
    'Unable to stop the live EyebeamAI call assist session.',
  )
}

export async function pauseLiveCallAssist(sessionId: string): Promise<ChunkingControlResult> {
  return sendBackgroundMessage<ChunkingControlResult>(
    { type: 'pause_live_call_assist', sessionId },
    'Unable to pause the live EyebeamAI STT session.',
  )
}

export async function resumeLiveCallAssist(sessionId: string): Promise<ChunkingControlResult> {
  return sendBackgroundMessage<ChunkingControlResult>(
    { type: 'resume_live_call_assist', sessionId },
    'Unable to resume the live EyebeamAI STT session.',
  )
}

export async function resetCallAssistStt(): Promise<SttResetResult> {
  return sendBackgroundMessage<SttResetResult>(
    { type: 'reset_call_assist_stt' },
    'Unable to reset the EyebeamAI STT runtime.',
  )
}
