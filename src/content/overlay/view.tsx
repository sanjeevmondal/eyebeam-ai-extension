import type { ReactNode } from 'react'
// import CallAssistPanel from '../../shared/components/CallAssistPanel'
import PitchResponseCard from '../../shared/components/PitchResponseCard'
import {
  HARDCODED_EXTENSION_PASSWORD,
  HARDCODED_EXTENSION_USERS,
} from '../../shared/constants'
import type { GeneratePitchPath } from '../../shared/types'
import { OVERLAY_STYLES } from '../style'
import {
  getAutoFetchClassName,
  // getCallAssistStatusLabel,
  getFrameClassName,
  getOverlayFrameStyle,
  getStatusLabel,
} from './helpers'
import type { OverlayDragPosition, OverlayState } from './state'
import CallAssistPanel from '../../shared/components/CallAssistPanel'

interface OverlayAccordionSectionProps {
  title: string
  description: string
  badge?: string
  isOpen: boolean
  onToggle: () => void
  children: ReactNode
}

interface OverlayViewActions {
  onToggleCollapsed: () => void
  onPointerDown: (pointerEvent: PointerEvent, frame: HTMLElement) => void
  onLogin: () => void
  onGeneratePitchPathChange: (path: GeneratePitchPath) => void
  onLoginUserIdChange: (value: string) => void
  onLoginPasswordChange: (value: string) => void
  onAutoFetchToggle: () => void
  onRefetchLead: () => void
  onTogglePitchAccordion: () => void
  onToggleCallAssistAccordion: () => void
  onCallAssistStartRecording: () => void
  onCallAssistStopRecording: () => void
  onCallAssistPauseToggle: () => void
  onCallAssistReset: () => void
  onCallAssistAnalyze: () => void
}

interface OverlayAppProps {
  state: OverlayState
  dragPosition: OverlayDragPosition | null
  actions: OverlayViewActions
}

const GENERATE_PITCH_PATH_OPTIONS: Array<{ label: string; value: GeneratePitchPath }> = [
  { label: 'V2', value: '/generate-pitch-v2' },
]

function OverlayHeader({
  state,
  onToggleCollapsed,
  onGeneratePitchPathChange,
}: {
  state: OverlayState
  onToggleCollapsed: () => void
  onGeneratePitchPathChange: (path: GeneratePitchPath) => void
}) {
  const toggleText = state.collapsed ? 'Open' : ''
  const toggleIcon = state.collapsed ? '‹' : '›'
  const toggleLabel = state.collapsed ? 'Open panel' : undefined

  return (
    <div className="header">
      <button
        type="button"
        className="toggle"
        data-overlay-toggle
        aria-label={toggleLabel}
        onClick={onToggleCollapsed}
      >
        <span className="toggle-icon" aria-hidden="true">{toggleIcon}</span>
        <span className="toggle-label">{toggleText}</span>
      </button>
      <div className="header-main">
        <span className="eyebrow">VC Dialer AI</span>
        <div className="path-switcher" role="group" aria-label="Pitch API version">
          {GENERATE_PITCH_PATH_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`path-button${state.generatePitchPath === option.value ? ' is-active' : ''}`}
              onClick={() => {
                onGeneratePitchPathChange(option.value)
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
        {!state.isAuthenticated ? (
          <>
            <p className="title">Login required</p>
            <p className="header-copy">Sign in from this page overlay or the extension popup before lead analysis starts.</p>
          </>
        ) : null}
      </div>
      <span className={`status ${state.isAuthenticated ? state.status : 'watching'}`}>
        {state.isAuthenticated ? getStatusLabel(state.status) : 'locked'}
      </span>
    </div>
  )
}

function OverlayAccordionSection({
  title,
  description,
  badge,
  isOpen,
  onToggle,
  children,
}: OverlayAccordionSectionProps) {
  return (
    <section className={`accordion-section${isOpen ? ' is-open' : ''}`}>
      <button
        type="button"
        className="accordion-toggle"
        aria-expanded={isOpen}
        onClick={onToggle}
      >
        <div className="accordion-heading">
          <span className="accordion-kicker">Overlay Module</span>
          <div className="accordion-title-row">
            <h3 className="accordion-title">{title}</h3>
            {badge ? <span className="accordion-badge">{badge}</span> : null}
          </div>
          <p className="accordion-copy">{description}</p>
        </div>
        <span className="accordion-chevron" aria-hidden="true">
          {isOpen ? '−' : '+'}
        </span>
      </button>
      {isOpen ? <div className="accordion-panel">{children}</div> : null}
    </section>
  )
}

function LoginOverlayBody({
  state,
  actions,
}: {
  state: OverlayState
  actions: OverlayViewActions
}) {
  return (
    <div className="body">
      <div className="login-card">
        <h3>Backend Login</h3>
        <p className="login-copy">Temporary local credentials are enabled for this build only.</p>
        <label className="field">
          <span>FastAPI base URL</span>
          <input
            className="field-input"
            data-overlay-field="backendUrl"
            value={state.backendUrl}
            readOnly
          />
        </label>
        <label className="field">
          <span>User ID</span>
          <select
            className="field-input"
            data-overlay-field="loginUserId"
            value={state.loginUserId}
            onChange={(event) => {
              actions.onLoginUserIdChange(event.currentTarget.value)
            }}
          >
            {HARDCODED_EXTENSION_USERS.map((userId) => (
              <option key={userId} value={userId}>{userId}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Password</span>
          <input
            className="field-input"
            type="password"
            data-overlay-field="loginPassword"
            value={state.loginPassword}
            onChange={(event) => {
              actions.onLoginPasswordChange(event.currentTarget.value)
            }}
          />
        </label>
        <div className="button-row">
          <button
            type="button"
            className="primary-button"
            data-overlay-login
            disabled={state.authSubmitting}
            onClick={actions.onLogin}
          >
            {state.authSubmitting ? 'Signing In...' : 'Sign In'}
          </button>
        </div>
        <p className="auth-meta">Users: {HARDCODED_EXTENSION_USERS.join(', ')} | Password: {HARDCODED_EXTENSION_PASSWORD}</p>
        {state.authError ? <p className="auth-error">{state.authError}</p> : null}
      </div>
    </div>
  )
}

function AuthenticatedOverlayBody({
  state,
  actions,
}: {
  state: OverlayState
  actions: OverlayViewActions
}) {
  const refetchDisabled = !state.lead || state.status === 'loading'
  const activeCallAssistLead = state.callAssistLeadSnapshot ?? state.lead
  const pitchDescription = state.pitch
    ? 'Generated brief ready for the current lead.'
    : state.message || 'Waiting for the AI response.'
  /*  @ts-ignore */
  const callAssistDescription = activeCallAssistLead
    ? `Focused on ${activeCallAssistLead.company || activeCallAssistLead.name || 'the active lead'}.`
    : 'Waiting for an active lead and transcript context.'

  return (
    <div className="body">
      <div className="control-row">
        <button
          type="button"
          className={getAutoFetchClassName(state.autoFetchEnabled)}
          data-overlay-auto-fetch-toggle
          onClick={actions.onAutoFetchToggle}
        >
          {state.autoFetchEnabled ? 'Auto-fetch On' : 'Auto-fetch Off'}
        </button>
        <button
          type="button"
          className="primary-button"
          data-overlay-refetch
          disabled={refetchDisabled}
          onClick={actions.onRefetchLead}
        >
          {state.status === 'loading' ? 'Fetching...' : 'Re-fetch'}
        </button>
      </div>
      <OverlayAccordionSection
        title="Lead Brief"
        description={pitchDescription}
        badge={state.pitch ? 'Raw' : undefined}
        isOpen={state.isPitchAccordionOpen}
        onToggle={actions.onTogglePitchAccordion}
      >
        <PitchResponseCard
          pitch={state.pitch}
          title="Lead Brief"
          showTitle={false}
          emptyMessage={state.message || 'Waiting for the AI response.'}
          containerClassName="card"
          badgeClassName="badge"
          contentClassName="raw-pitch-content"
          messageClassName="lede"
        />
      </OverlayAccordionSection>
      <OverlayAccordionSection
        title="Call Assist"
        description={callAssistDescription}
        badge={state.pitch ? 'Raw' : undefined}
        isOpen={state.isCallAssistAccordionOpen}
        // isOpen={false}
        onToggle={actions.onToggleCallAssistAccordion}
      >
        <CallAssistPanel
          lead={state.callAssistLeadSnapshot ?? state.lead}
          showHeader={false}
          transcript={state.callAssistTranscript}
          transcriptEvents={state.callAssistTranscriptEvents}
          recordingStatus={state.callAssistRecordingStatus}
          currentCallId={state.callAssistCallId}
          onStartRecording={actions.onCallAssistStartRecording}
          onStopRecording={actions.onCallAssistStopRecording}
          onPauseToggle={actions.onCallAssistPauseToggle}
          onReset={actions.onCallAssistReset}
          onAnalyze={actions.onCallAssistAnalyze}
          isAnalyzing={state.callAssistStatus === 'analyzing'}
          status={state.callAssistStatus}
          errorMessage={state.callAssistError}
          resultMessage={state.callAssistResultMessage}
          guidance={state.callAssistGuidance}
        />
      </OverlayAccordionSection>
    </div>
  )
}

export function OverlayApp({ state, dragPosition, actions }: OverlayAppProps) {
  return (
    <>
      <style>{OVERLAY_STYLES}</style>
      <div
        className={getFrameClassName(state.collapsed)}
        data-overlay-frame
        style={getOverlayFrameStyle(state, dragPosition)}
        onPointerDown={(event) => {
          actions.onPointerDown(event.nativeEvent, event.currentTarget)
        }}
      >
        <div className="shell">
          <OverlayHeader
            state={state}
            onToggleCollapsed={actions.onToggleCollapsed}
            onGeneratePitchPathChange={actions.onGeneratePitchPathChange}
          />
          {state.isAuthenticated ? (
            <AuthenticatedOverlayBody state={state} actions={actions} />
          ) : (
            <LoginOverlayBody state={state} actions={actions} />
          )}
        </div>
      </div>
    </>
  )
}
