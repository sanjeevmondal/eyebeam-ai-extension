import {
  DEFAULT_BACKEND_URL,
  DEFAULT_GENERATE_PITCH_PATH,
  HARDCODED_EXTENSION_PASSWORD,
  HARDCODED_EXTENSION_USERS,
} from '../../shared/constants'
import type { CallAssistAnalyzeResult, GeneratePitchPath, LeadPayload } from '../../shared/types'

export type OverlayStatus = 'watching' | 'loading' | 'ready' | 'error'

export interface OverlayState {
  status: OverlayStatus
  lead: LeadPayload | null
  pitch: string | null
  message: string
  isPitchAccordionOpen: boolean
  isCallAssistAccordionOpen: boolean
  autoFetchEnabled: boolean
  collapsed: boolean
  isAuthenticated: boolean
  backendUrl: string
  generatePitchPath: GeneratePitchPath
  authToken: string
  authUserId: string
  loginUserId: string
  loginPassword: string
  authError: string
  authSubmitting: boolean
  callAssistTranscript: string
  callAssistTranscriptEvents: CallAssistTranscriptEvent[]
  callAssistStatus: 'idle' | 'analyzing' | 'ready' | 'error'
  callAssistError: string
  callAssistGuidance: CallAssistAnalyzeResult | null
  callAssistCallId: string
  callAssistLeadSnapshot: LeadPayload | null
  callAssistRecordingStatus: 'idle' | 'requesting' | 'recording' | 'paused' | 'stopped' | 'error'
  callAssistRecordingMessage: string
  callAssistResultMessage: string
}

export interface CallAssistTranscriptEvent {
  role: 'client' | 'mixed'
  text: string
  receivedAtMs: number
}

export interface OverlayDragPosition {
  top: number
  left: number
}

export const INITIAL_OVERLAY_STATE: OverlayState = {
  status: 'watching',
  lead: null,
  pitch: null,
  message: 'Watching the dialer page for the active lead.',
  isPitchAccordionOpen: true,
  isCallAssistAccordionOpen: false,
  autoFetchEnabled: true,
  collapsed: false,
  isAuthenticated: false,
  backendUrl: DEFAULT_BACKEND_URL,
  generatePitchPath: DEFAULT_GENERATE_PITCH_PATH,
  authToken: '',
  authUserId: '',
  loginUserId: HARDCODED_EXTENSION_USERS[0],
  loginPassword: HARDCODED_EXTENSION_PASSWORD,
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
  callAssistResultMessage: 'Start live capture in the panel, stop when the call segment is ready, then click Analyze.',
}
