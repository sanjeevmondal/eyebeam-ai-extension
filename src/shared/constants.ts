import type { ExtensionState } from './types'

const ENV_BACKEND_URL = import.meta.env.VITE_BACKEND_URL?.trim()
const ENV_RECORDER_CONTROL_BASE_URL = import.meta.env.VITE_RECORDER_CONTROL_BASE_URL?.trim()
const ENV_EYEBEAM_WS_URL = import.meta.env.VITE_EYEBEAM_WS_URL?.trim()

export const DEFAULT_BACKEND_URL =
  ENV_BACKEND_URL?.replace(/\/+$/, '') || 'http://127.0.0.1:8000'
export const DEFAULT_RECORDER_CONTROL_BASE_URL =
  ENV_RECORDER_CONTROL_BASE_URL?.replace(/\/+$/, '') || 'http://127.0.0.1:8765'
export const DEFAULT_EYEBEAM_WS_URL = ENV_EYEBEAM_WS_URL?.trim() || 'ws://127.0.0.1:8766/ws/control'
export const DEFAULT_GENERATE_PITCH_PATH = '/generate-pitch-v2' as const
export const HARDCODED_EXTENSION_USERS = [
  'agent8132',
  'agent8133',
  'agent8134',
  'agent8135',
  'agent8136',
] as const
export const HARDCODED_EXTENSION_PASSWORD = 'vcdialer-demo'

export const DEFAULT_EXTENSION_STATE: ExtensionState = {
  backendUrl: DEFAULT_BACKEND_URL,
  generatePitchPath: DEFAULT_GENERATE_PITCH_PATH,
  authToken: '',
  authUserId: '',
  isAuthenticated: false,
  currentLead: null,
  lastPitch: null,
  lastGeminiResponse: null,
  lastError: '',
  lastUpdatedAt: '',
}

export const EXTENSION_STORAGE_KEYS = [
  'generatePitchPath',
  'authToken',
  'authUserId',
  'isAuthenticated',
  'currentLead',
  'lastPitch',
  'lastGeminiResponse',
  'lastError',
  'lastUpdatedAt',
] as const
