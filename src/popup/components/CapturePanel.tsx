import type { TabCaptureStateResult } from '../../shared/types'

interface CapturePanelProps {
  capture: TabCaptureStateResult
  busy: boolean
  onStart: () => void
  onStop: () => void
  onRefresh: () => void
}

function getCaptureSummary(capture: TabCaptureStateResult): string {
  if (capture.status === 'recording') {
    return 'Tab capture is active. The content overlay will buffer audio chunks locally.'
  }

  if (capture.status === 'starting') {
    return 'Starting tab capture through chrome.tabCapture...'
  }

  if (capture.status === 'stopping') {
    return 'Stopping the offscreen recorder...'
  }

  if (capture.status === 'error') {
    return capture.error || 'Tab capture failed.'
  }

  return 'Capture is idle. Start it from this popup or the in-page panel without opening the screen-share chooser.'
}

export default function CapturePanel({
  capture,
  busy,
  onStart,
  onStop,
  onRefresh,
}: CapturePanelProps) {
  const isActive = capture.status === 'recording' || capture.status === 'starting'

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Tab Capture</h2>
          <p className="panel-copy">{getCaptureSummary(capture)}</p>
        </div>
        <span className="pill">{capture.status}</span>
      </div>

      <div className="panel-actions">
        <button type="button" className="primary" disabled={busy || isActive} onClick={onStart}>
          {busy && !isActive ? 'Starting...' : 'Start Capture'}
        </button>
        <button type="button" className="secondary" disabled={busy || !isActive} onClick={onStop}>
          {busy && isActive ? 'Stopping...' : 'Stop Capture'}
        </button>
        <button type="button" className="secondary" disabled={busy} onClick={onRefresh}>
          Refresh
        </button>
      </div>

      <p className={`status-line ${capture.status === 'error' ? 'error' : 'idle'}`}>
        Active tab: {capture.tabId ?? 'none'}
      </p>
    </section>
  )
}
