import { getBackendToneLabel, type HealthStatus } from '../lib/health'

interface BackendPanelProps {
  backendUrl: string
  authUserId: string
  health: HealthStatus
  onCheckBackend: () => void
  onSignOut: () => void
}

export default function BackendPanel({
  backendUrl,
  authUserId,
  health,
  onCheckBackend,
  onSignOut,
}: BackendPanelProps) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Backend Routing</h2>
          <p className="panel-copy">
            Signed in as {authUserId || 'extension user'} and connected to the FastAPI service.
          </p>
        </div>
        <div className="panel-actions">
          <button type="button" className="secondary" onClick={onCheckBackend}>
            Check health
          </button>
          <button type="button" className="secondary" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </div>
      <label className="field">
        <span>FastAPI base URL</span>
        <input
          value={backendUrl}
          readOnly
        />
      </label>
      <p className={`status-line ${health.tone}`}>
        {getBackendToneLabel(health.tone)}: {health.message}
      </p>
    </section>
  )
}
