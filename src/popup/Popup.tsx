import { useEffect, useState } from 'react'

import type { BackgroundResponse, HealthResult, LogoutResult, TabCaptureStateResult } from '../shared/types'
import BackendPanel from './components/BackendPanel'
import CapturePanel from './components/CapturePanel'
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
  const [capture, setCapture] = useState<TabCaptureStateResult>({
    success: true,
    status: 'idle',
    tabId: null,
    error: '',
  })
  const [captureBusy, setCaptureBusy] = useState(false)

  const syncCaptureState = async () => {
    const response = (await chrome.runtime.sendMessage({
      type: 'get_tab_capture_state',
    })) as BackgroundResponse<TabCaptureStateResult>

    if (!response.ok) {
      throw new Error(response.error || 'Unable to read tab capture state.')
    }

    setCapture(response.result)
  }

  const startCapture = async () => {
    setCaptureBusy(true)
    try {
      const response = (await chrome.runtime.sendMessage({
        type: 'start_tab_capture',
      })) as BackgroundResponse<TabCaptureStateResult>

      if (!response.ok) {
        throw new Error(response.error || 'Unable to start tab capture.')
      }

      setCapture(response.result)
    } catch (error) {
      setCapture({
        success: true,
        status: 'error',
        tabId: capture.tabId,
        error: error instanceof Error ? error.message : 'Unable to start tab capture.',
      })
    } finally {
      setCaptureBusy(false)
    }
  }

  const stopCapture = async () => {
    setCaptureBusy(true)
    try {
      const response = (await chrome.runtime.sendMessage({
        type: 'stop_tab_capture',
      })) as BackgroundResponse<TabCaptureStateResult>

      if (!response.ok) {
        throw new Error(response.error || 'Unable to stop tab capture.')
      }

      setCapture(response.result)
    } catch (error) {
      setCapture({
        success: true,
        status: 'error',
        tabId: capture.tabId,
        error: error instanceof Error ? error.message : 'Unable to stop tab capture.',
      })
    } finally {
      setCaptureBusy(false)
    }
  }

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

  useEffect(() => {
    if (typeof chrome === 'undefined' || !state.isAuthenticated) {
      return
    }

    const timerId = window.setTimeout(() => {
      void syncCaptureState().catch(() => {
        // Ignore popup hydration failures and let the user refresh manually.
      })
    }, 0)

    return () => {
      window.clearTimeout(timerId)
    }
  }, [state.isAuthenticated])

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
          <CapturePanel
            capture={capture}
            busy={captureBusy}
            onStart={() => {
              void startCapture()
            }}
            onStop={() => {
              void stopCapture()
            }}
            onRefresh={() => {
              void syncCaptureState()
            }}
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
