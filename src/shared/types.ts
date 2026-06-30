export interface LeadPayload {
  name: string
  company: string
  address1: string
  address2: string
  address3?: string
  city?: string
  state?: string
  postalCode?: string
  title: string
  phone: string
  email: string
  website: string
  comments?: string
  notes: string
  sourceUrl: string
  detectedAt: string
  rawText: string
}

export interface PitchLeadPayload {
  company: string
  website: string
  address1: string
  address2: string
  address3: string
  city: string
  state: string
  postalCode: string
  phone: string
  email: string
  comments: string
}

export type GeneratePitchPath = '/generate-pitch-v2'

export interface PitchPayload {
  leadSummary: string
  opener: string
  talkingPoints: string[]
  discoveryQuestion: string
  callObjective: string
}

export interface WebsiteCheckResult {
  exactDomainChecked: string
  domainAge: string
  directWebsiteResult: string
  redirectResult: string
  searchVerification: string
  websiteDecision: string
  finalUrl: string
  finalDomain: string
  pageTitle: string
  technology: string
  contentExcerpt: string
}

export interface LeadAnalysisResult {
  success: boolean
  leadId: string
  cacheKey: string
  cacheHit: boolean
  receivedAt: string
  generatedAt: string
  lead: LeadPayload
  websiteCheck: WebsiteCheckResult
  pitch: GeminiResponse
  salesAngles: string[]
  objectionHandling: string[]
  recommendedNextStep: string
}

export interface GeneratePitchResult {
  success: boolean
  pitch: GeminiResponse
  generatedAt: string
}

export interface CallAssistAnalyzeRequest {
  domainName: string
  transcript: string
  clientTranscript?: string
  callId: string
  agentId: string
}

export interface CallAssistSuggestion {
  question: string
  answer: string
}

export interface CallAssistConversationSummary {
  summary: string
  points: string[]
}

export interface CallAssistAnalyzeResult {
  success: boolean
  agentPitch: string
  conversationSummary: CallAssistConversationSummary
  clientQuestionsAnswers: CallAssistSuggestion[]
  discussionSuggestions: string[]
  transcript: string
  clientTranscript: string
  language: string
  durationSeconds: number
  callId: string
  generatedAt: string
}

export interface RecorderStatusSnapshot {
  isRecording: boolean
  isPaused: boolean
  sessionId: string
  secondsRecorded: number
  selectedDevice: string
  availableDevices: string[]
  serverUrl: string | null
  serverError: string | null
}

export interface RecorderControlResult {
  ok: boolean
  message: string
  recording: RecorderStatusSnapshot
}

export interface TabCaptureStateResult {
  success: boolean
  status: 'idle' | 'starting' | 'recording' | 'stopping' | 'error'
  tabId: number | null
  error: string
}

export interface LiveCallAssistSessionStateEvent {
  type: 'session.state'
  sessionId: string
  status: string
  callId?: string
  agentId?: string
  ownerUserId?: string
}

export interface LiveCallAssistTranscriptEvent {
  type: 'transcript.final'
  sessionId: string
  sequence: number
  role?: 'client' | 'mixed'
  text: string
  fullText: string
  clientTranscript?: string
  language: string
  durationSeconds: number
}

export interface LiveCallAssistErrorEvent {
  type: 'session.error'
  sessionId: string
  code: string
  message: string
}

export type LiveCallAssistEvent =
  | LiveCallAssistSessionStateEvent
  | LiveCallAssistTranscriptEvent
  | LiveCallAssistErrorEvent

export interface LoginRequest {
  userId: string
  password: string
}

export interface LoginResult {
  success: boolean
  userId: string
  token: string
  message: string
}

export interface LogoutResult {
  success: boolean
  message: string
}

export interface SttResetResult {
  success: boolean
  message: string
}

export interface ExtensionState {
  backendUrl: string
  generatePitchPath: GeneratePitchPath
  authToken: string
  authUserId: string
  isAuthenticated: boolean
  currentLead: LeadPayload | null
  lastPitch: string | null
  lastGeminiResponse: GeminiResponse | null
  lastError: string
  lastUpdatedAt: string
}

export interface HealthResult {
  success: boolean
  status: string
  service: string
  sttReady?: boolean
  sttStatus?: string
}

export interface DigitalPresenceCheck {
  exact_domain_checked: string
  business_name_search: string
  industry_type: string
  website: string
  website_page_issue: string
  domain_age: string
  mobile_app: string
  website_design: string
  google_and_social_media_presence: string
  ads: string
  website_cms_or_technology: string
  bot_opportunity: string
}

export interface SalesAngle {
  title: string
  description: string
}

export interface CaseStudy {
  client_requirement: string
  how_we_solved_it: string
}

export interface GeminiResponse {
  pitch: string
  digital_presence_check: DigitalPresenceCheck
  sales_angles: SalesAngle[]
  case_study: CaseStudy
}

export type BackgroundMessage =
  | { type: 'generate_pitch'; lead: LeadPayload }
  | { type: 'analyze_call_assist'; payload: CallAssistAnalyzeRequest }
  | { type: 'get_recorder_status' }
  | { type: 'start_live_call_assist'; sessionId: string; callId: string; agentId: string; authToken: string }
  | { type: 'stop_live_call_assist'; sessionId: string }
  | { type: 'pause_live_call_assist'; sessionId: string }
  | { type: 'resume_live_call_assist'; sessionId: string }
  | { type: 'reset_call_assist_stt' }
  | { type: 'start_tab_capture' }
  | { type: 'stop_tab_capture' }
  | { type: 'flush_tab_capture' }
  | { type: 'get_tab_capture_state' }
  | { type: 'login'; userId: string; password: string }
  | { type: 'logout' }
  | { type: 'check_health' }

export type BackgroundResponse<T> =
  | { ok: true; result: T }
  | { ok: false; error: string }
