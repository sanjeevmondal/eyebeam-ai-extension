import {
  DEFAULT_BACKEND_URL,
  DEFAULT_EXTENSION_STATE,
  DEFAULT_GENERATE_PITCH_PATH,
  EXTENSION_STORAGE_KEYS,
} from './constants'
import type { ExtensionState, GeneratePitchPath } from './types'

type PersistedExtensionState = Omit<ExtensionState, 'backendUrl'>

export function normalizeBackendUrl(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return DEFAULT_BACKEND_URL
  }

  return value.trim().replace(/\/+$/, '')
}

export function normalizeGeneratePitchPath(value: unknown): GeneratePitchPath {
  if (value === '/generate-pitch-v2') {
    return value
  }

  return DEFAULT_GENERATE_PITCH_PATH
}

export async function loadExtensionState(): Promise<ExtensionState> {
  const stored = (await chrome.storage.local.get(
    EXTENSION_STORAGE_KEYS,
  )) as Partial<ExtensionState>

  return {
    ...DEFAULT_EXTENSION_STATE,
    ...stored,
    backendUrl: DEFAULT_BACKEND_URL,
    generatePitchPath: normalizeGeneratePitchPath(stored.generatePitchPath),
  }
}

export async function syncRuntimeExtensionState(): Promise<ExtensionState> {
  const stored = (await chrome.storage.local.get(
    EXTENSION_STORAGE_KEYS,
  )) as Partial<PersistedExtensionState>

  const nextState: ExtensionState = {
    ...DEFAULT_EXTENSION_STATE,
    ...stored,
    backendUrl: DEFAULT_BACKEND_URL,
    generatePitchPath: normalizeGeneratePitchPath(stored.generatePitchPath),
  }

  const { backendUrl: _backendUrl, ...persistedState } = nextState
  await chrome.storage.local.set(persistedState)
  await chrome.storage.local.remove('backendUrl')
  return nextState
}

export async function getStoredBackendUrl(): Promise<string> {
  return DEFAULT_BACKEND_URL
}

export async function getStoredGeneratePitchPath(): Promise<GeneratePitchPath> {
  const stored = await chrome.storage.local.get('generatePitchPath')
  return normalizeGeneratePitchPath(stored.generatePitchPath)
}

export async function getStoredAuthToken(): Promise<string> {
  const stored = await chrome.storage.local.get('authToken')
  return typeof stored.authToken === 'string' ? stored.authToken : ''
}

export async function updateExtensionState(partial: Partial<ExtensionState>): Promise<void> {
  const { backendUrl: _backendUrl, ...persistedPartial } = partial
  await chrome.storage.local.set(persistedPartial)
}

export async function saveGeneratePitchPath(value: GeneratePitchPath): Promise<GeneratePitchPath> {
  const normalizedPath = normalizeGeneratePitchPath(value)
  await updateExtensionState({ generatePitchPath: normalizedPath })
  return normalizedPath
}

export async function saveAuthSession(token: string, userId: string): Promise<void> {
  await updateExtensionState({
    authToken: token,
    authUserId: userId,
    isAuthenticated: true,
    lastError: '',
  })
}

export async function clearAuthSession(): Promise<void> {
  await updateExtensionState({
    authToken: '',
    authUserId: '',
    isAuthenticated: false,
  })
}
