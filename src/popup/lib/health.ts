import { DEFAULT_BACKEND_URL } from '../../shared/constants'
import type { BackgroundResponse, HealthResult } from '../../shared/types'

export type HealthTone = 'idle' | 'healthy' | 'error'

export interface HealthStatus {
  tone: HealthTone
  message: string
}

export const INITIAL_HEALTH_STATUS: HealthStatus = {
  tone: 'idle',
  message: 'Backend has not been checked yet.',
}

export function getBackendToneLabel(tone: HealthTone): string {
  if (tone === 'healthy') {
    return 'Connected'
  }

  if (tone === 'error') {
    return 'Attention'
  }

  return 'Unchecked'
}

export async function fetchHealthFromBackend(baseUrl: string): Promise<HealthResult> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), 4000)

  try {
    const response = await fetch(`${(baseUrl || DEFAULT_BACKEND_URL).replace(/\/+$/, '')}/health`, {
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`Backend request failed with ${response.status}`)
    }

    return (await response.json()) as HealthResult
  } finally {
    window.clearTimeout(timeoutId)
  }
}

export async function sendHealthCheckMessage(): Promise<BackgroundResponse<HealthResult>> {
  return new Promise((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      reject(new Error('Extension background did not respond.'))
    }, 2500)

    chrome.runtime
      .sendMessage({
        type: 'check_health',
      })
      .then((response: BackgroundResponse<HealthResult>) => {
        window.clearTimeout(timeoutId)
        resolve(response)
      })
      .catch((error: unknown) => {
        window.clearTimeout(timeoutId)
        reject(error)
      })
  })
}
