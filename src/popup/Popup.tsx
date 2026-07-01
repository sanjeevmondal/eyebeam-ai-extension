import { useState } from 'react'

import type { BackgroundResponse, HealthResult, LogoutResult } from '../shared/types'
import BackendPanel from './components/BackendPanel'
// import GeminiResponsePanel from './components/GeminiResponsePanel'
// import LeadPanel from './components/LeadPanel'
import LoginPanel from './components/LoginPanel'
// import PitchPanel from './components/PitchPanel'
// import PopupHero from './components/PopupHero'
import { useExtensionState } from './hooks/useExtensionState'
import {
  fetchHealthFromBackend,
  INITIAL_HEALTH_STATUS,
  type HealthStatus,
  sendHealthCheckMessage,
} from './lib/health'

function isHealthyResponse(response: HealthResult | undefined): response is HealthResult {
  return Boolean(response)
}

export default function Popup() {
  const { state } = useExtensionState()
  const [health, setHealth] = useState<HealthStatus>(INITIAL_HEALTH_STATUS)

  const checkBackend = async () => {
    setHealth({
      tone: 'idle',
      message: 'Checking FastAPI health endpoint...',
    })

    try {
      const response = await sendHealthCheckMessage()

      if (!response.ok || !isHealthyResponse(response.result)) {
        throw new Error(response.ok ? 'Unable to reach backend.' : response.error)
      }

      setHealth({
        tone: response.result.sttReady === false ? 'error' : 'healthy',
        message: response.result.sttStatus
          ? `${response.result.status}: ${response.result.sttStatus}`
          : `${response.result.status}: ${response.result.service}`,
      })
      return
    } catch {
      try {
        const result = await fetchHealthFromBackend(state.backendUrl)
        setHealth({
          tone: result.sttReady === false ? 'error' : 'healthy',
          message: result.sttStatus
            ? `${result.status}: ${result.sttStatus}`
            : `${result.status}: ${result.service}`,
        })
        return
      } catch (directError) {
        const message =
          directError instanceof Error ? directError.message : 'Unable to reach backend.'

        setHealth({
          tone: 'error',
          message,
        })
      }
    }
  }

  const signOut = async () => {
    const response = (await chrome.runtime.sendMessage({
      type: 'logout',
    })) as BackgroundResponse<LogoutResult>
    setHealth(INITIAL_HEALTH_STATUS)
    if (!response.ok) {
      // The background flow clears local auth even if the backend logout request fails.
      console.warn(response.error || 'Unable to sign out cleanly.')
    }
  }

  return (
    <main className="popup-shell">
      {state.isAuthenticated ? (
        <>
          {/* <PopupHero
            healthTone={health.tone}
            hasLead={Boolean(state.currentLead)}
            hasPitch={Boolean(state.lastPitch)}
          /> */}
          <BackendPanel
            backendUrl={state.backendUrl}
            authUserId={state.authUserId}
            health={health}
            onCheckBackend={checkBackend}
            onSignOut={signOut}
          />
          {/* <LeadPanel lead={state.currentLead} /> */}
          {/* <PitchPanel
            pitch={state.lastPitch}
            lastError={state.lastError}
            lastUpdatedAt={state.lastUpdatedAt}
          /> */}
          {/* <GeminiResponsePanel response={state.lastGeminiResponse} /> */}
        </>
      ) : (
        <LoginPanel
          onLoginSuccess={() => setHealth(INITIAL_HEALTH_STATUS)}
        />
      )}
    </main>
  )
}
