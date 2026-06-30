export const OVERLAY_STYLES = `
  :host { all: initial; }
  * { box-sizing: border-box; }
  .frame {
    position: fixed;
    top: 18px;
    right: 18px;
    z-index: 2147483647;
    width: min(640px, calc(100vw - 24px));
    max-height: calc(100vh - 20px);
    overflow: auto;
    border-radius: 28px;
    border: 1px solid rgba(16, 33, 52, 0.12);
    background:
      radial-gradient(circle at top right, rgba(255, 199, 107, 0.18), transparent 32%),
      radial-gradient(circle at top left, rgba(45, 212, 191, 0.15), transparent 26%),
      linear-gradient(180deg, rgba(248, 251, 255, 0.98), rgba(239, 245, 250, 0.98));
    box-shadow:
      0 32px 80px rgba(15, 23, 42, 0.18),
      inset 0 1px 0 rgba(255, 255, 255, 0.78);
    color: #112031;
    font-family: "Avenir Next", "IBM Plex Sans", "Segoe UI", sans-serif;
    animation: panel-enter 180ms ease-out;
    backdrop-filter: blur(14px);
    transition:
      width 180ms ease,
      transform 180ms ease,
      box-shadow 180ms ease;
    position: fixed;
  }
  .frame.collapsed {
    width: 64px;
    overflow: hidden;
    cursor: grab;
  }
  .frame.collapsed.dragging {
    cursor: grabbing;
    user-select: none;
  }
  .frame.collapsed .shell {
    padding: 10px 8px;
  }
  .frame.collapsed .body {
    display: none;
  }
  @keyframes panel-enter {
    from {
      opacity: 0;
      transform: translateY(10px) scale(0.98);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }
  .shell {
    padding: 18px;
    display: grid;
    gap: 14px;
  }
  .header {
    padding: 18px;
    padding-right: 64px;
    border-radius: 22px;
    background:
      linear-gradient(135deg, rgba(10, 25, 47, 0.96), rgba(24, 55, 94, 0.92)),
      #10233a;
    color: #eff6ff;
    display: flex;
    justify-content: space-between;
    gap: 16px;
    align-items: flex-start;
    position: relative;
    overflow: hidden;
  }
  .header-main {
    min-width: 0;
    flex: 1 1 auto;
    display: grid;
    gap: 10px;
  }
  .path-switcher {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 8px;
    position: relative;
    z-index: 1;
  }
  .path-button {
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: rgba(255, 255, 255, 0.08);
    color: rgba(239, 246, 255, 0.86);
    min-width: 54px;
    padding: 8px 12px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
    transition:
      transform 120ms ease,
      background 120ms ease,
      border-color 120ms ease,
      color 120ms ease;
  }
  .path-button:hover {
    transform: translateY(-1px);
    background: rgba(255, 255, 255, 0.14);
    border-color: rgba(255, 255, 255, 0.22);
  }
  .path-button.is-active {
    background: linear-gradient(135deg, #ffd071, #f59e0b);
    border-color: rgba(255, 208, 113, 0.72);
    color: #10233a;
    box-shadow: 0 10px 24px rgba(245, 158, 11, 0.28);
  }
  .header::after {
    content: "";
    position: absolute;
    inset: auto -26px -46px auto;
    width: 150px;
    height: 150px;
    border-radius: 999px;
    background: rgba(255, 206, 112, 0.14);
  }
  .eyebrow {
    display: inline-flex;
    padding: 6px 11px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    background: rgba(255, 255, 255, 0.14);
    color: #d8f3ff;
  }
  .title {
    margin: 10px 0 6px;
    font-size: 24px;
    font-weight: 700;
    line-height: 1.05;
    letter-spacing: -0.03em;
  }
  .header-copy {
    margin: 0;
    max-width: 240px;
    font-size: 13px;
    line-height: 1.5;
    color: rgba(226, 232, 240, 0.84);
  }
  .status {
    min-width: 108px;
    text-align: center;
    padding: 8px 12px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    position: relative;
    z-index: 1;
  }
  .status.watching { background: rgba(56, 189, 248, 0.18); color: #c8f1ff; }
  .status.loading { background: rgba(251, 191, 36, 0.18); color: #fde68a; }
  .status.ready { background: rgba(74, 222, 128, 0.18); color: #c7f9cc; }
  .status.error { background: rgba(248, 113, 113, 0.18); color: #fecaca; }
  .toggle {
    position: absolute;
    top: 14px;
    right: 14px;
    z-index: 2;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: rgba(255, 255, 255, 0.12);
    color: #eff6ff;
    min-width: 42px;
    height: 38px;
    padding: 0 10px 0 12px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    justify-content: center;
    font-size: 11px;
    font-weight: 800;
    line-height: 1;
    cursor: pointer;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.12),
      0 10px 24px rgba(15, 23, 42, 0.12);
    transition:
      transform 120ms ease,
      background 120ms ease,
      border-color 120ms ease,
      box-shadow 120ms ease;
  }
  .toggle:hover {
    transform: translateY(-1px);
    background: rgba(255, 255, 255, 0.18);
    border-color: rgba(255, 255, 255, 0.28);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.16),
      0 12px 28px rgba(15, 23, 42, 0.16);
  }
  .toggle-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    font-size: 12px;
    flex: 0 0 auto;
  }
  .toggle-label {
    white-space: nowrap;
  }
  .frame.collapsed .header {
    padding: 10px 8px;
    min-height: 140px;
    align-items: center;
    justify-content: center;
  }
  .frame.collapsed .header-main,
  .frame.collapsed .status {
    display: none;
  }
  .frame.collapsed .toggle {
    position: static;
    width: 48px;
    height: 132px;
    min-width: 48px;
    padding: 10px 0;
    border-radius: 22px;
    writing-mode: vertical-rl;
    text-orientation: mixed;
    letter-spacing: 0.08em;
    gap: 10px;
    background:
      linear-gradient(180deg, rgba(24, 55, 94, 0.96), rgba(10, 25, 47, 0.98)),
      #10233a;
  }
  .frame.collapsed .toggle-icon {
    width: 22px;
    height: 22px;
    font-size: 13px;
  }
  .frame.collapsed .toggle-label {
    font-size: 10px;
  }
  .body {
    display: grid;
    gap: 14px;
  }
  .accordion-section {
    padding: 14px;
    border-radius: 24px;
    background: rgba(255, 255, 255, 0.72);
    border: 1px solid rgba(148, 163, 184, 0.18);
    box-shadow:
      0 18px 38px rgba(15, 23, 42, 0.06),
      inset 0 1px 0 rgba(255, 255, 255, 0.72);
    display: grid;
    gap: 12px;
  }
  .accordion-section.is-open {
    background:
      linear-gradient(180deg, rgba(255, 255, 255, 0.86), rgba(245, 249, 255, 0.9));
  }
  .accordion-toggle {
    width: 100%;
    border: 0;
    padding: 0;
    background: transparent;
    color: inherit;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    text-align: left;
    cursor: pointer;
  }
  .accordion-heading {
    min-width: 0;
    display: grid;
    gap: 6px;
  }
  .accordion-kicker {
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #6b7a90;
  }
  .accordion-title-row {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .accordion-title {
    margin: 0;
    font-size: 18px;
    line-height: 1.1;
    letter-spacing: -0.02em;
    color: #10233a;
  }
  .accordion-copy {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    color: #526277;
  }
  .accordion-badge {
    display: inline-flex;
    align-items: center;
    padding: 5px 10px;
    border-radius: 999px;
    background: rgba(191, 219, 254, 0.36);
    color: #1d4ed8;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .accordion-chevron {
    flex: 0 0 auto;
    width: 34px;
    height: 34px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.9);
    border: 1px solid rgba(148, 163, 184, 0.18);
    color: #10233a;
    font-size: 20px;
    line-height: 1;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72);
  }
  .accordion-panel {
    display: grid;
    gap: 12px;
  }
  .login-card {
    padding: 16px;
    border-radius: 22px;
    background: rgba(255, 255, 255, 0.86);
    border: 1px solid rgba(148, 163, 184, 0.18);
    box-shadow:
      0 18px 38px rgba(15, 23, 42, 0.06),
      inset 0 1px 0 rgba(255, 255, 255, 0.75);
    display: grid;
    gap: 12px;
  }
  .login-card h3 {
    margin: 0;
    font-size: 16px;
    color: #102238;
  }
  .login-copy {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    color: #4f5f74;
  }
  .field {
    display: grid;
    gap: 8px;
    color: #5f6f84;
    font-size: 12px;
    font-weight: 700;
  }
  .field-input {
    width: 100%;
    border: 1px solid rgba(18, 35, 56, 0.12);
    border-radius: 14px;
    padding: 11px 12px;
    color: #10233a;
    background: rgba(255, 255, 255, 0.9);
    font: inherit;
  }
  .field-select {
    appearance: none;
  }
  .field-textarea {
    min-height: 116px;
    resize: vertical;
    line-height: 1.55;
  }
  .button-row {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }
  .control-row {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }
  .primary-button,
  .secondary-button {
    border: none;
    border-radius: 14px;
    padding: 10px 13px;
    font: inherit;
    font-weight: 800;
    cursor: pointer;
    transition:
      transform 120ms ease,
      box-shadow 120ms ease;
  }
  .primary-button:hover,
  .secondary-button:hover {
    transform: translateY(-1px);
    box-shadow: 0 10px 20px rgba(15, 23, 42, 0.08);
  }
  .primary-button {
    background: linear-gradient(135deg, #0f766e, #0f9d87);
    color: #ffffff;
  }
  .secondary-button {
    background: #e0f2fe;
    color: #075985;
  }
  .secondary-button.is-active {
    background: linear-gradient(135deg, #0f766e, #0f9d87);
    color: #ffffff;
  }
  .secondary-button.is-paused {
    background: linear-gradient(135deg, #f59e0b, #d97706);
    color: #ffffff;
  }
  .secondary-button.is-inactive {
    background: #e2e8f0;
    color: #475569;
  }
  .secondary-button:disabled,
  .primary-button:disabled {
    cursor: not-allowed;
    opacity: 0.65;
    transform: none;
    box-shadow: none;
  }
  .auth-meta {
    font-size: 12px;
    color: #4f5f74;
  }
  .auth-error {
    font-size: 12px;
    color: #b91c1c;
  }
  .hero-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }
  .metric {
    padding: 12px;
    border-radius: 18px;
    background: rgba(255, 255, 255, 0.88);
    border: 1px solid rgba(148, 163, 184, 0.16);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72);
  }
  .metric-label {
    display: block;
    margin-bottom: 6px;
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #6b7a90;
  }
  .metric-value {
    font-size: 14px;
    font-weight: 700;
    line-height: 1.25;
    color: #112031;
  }
  .card {
    padding: 16px;
    border-radius: 22px;
    background: rgba(255, 255, 255, 0.86);
    border: 1px solid rgba(148, 163, 184, 0.18);
    box-shadow:
      0 18px 38px rgba(15, 23, 42, 0.06),
      inset 0 1px 0 rgba(255, 255, 255, 0.75);
  }
  .card h3 {
    margin: 0 0 12px;
    font-size: 12px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #5a6a81;
  }
  .name {
    font-size: 22px;
    font-weight: 700;
    margin: 0 0 6px;
    color: #0f172a;
    letter-spacing: -0.03em;
  }
  .meta, .detail {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    color: #334155;
  }
  .lede {
    margin: 0 0 14px;
    font-size: 14px;
    line-height: 1.55;
    color: #243447;
  }
  .chip-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-top: 14px;
  }
  .chip {
    padding: 12px;
    border-radius: 16px;
    background: linear-gradient(180deg, rgba(248, 250, 252, 0.96), rgba(241, 245, 249, 0.92));
    border: 1px solid rgba(148, 163, 184, 0.14);
  }
  .chip-label {
    display: block;
    margin-bottom: 6px;
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #73839a;
  }
  .chip-value {
    display: block;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.35;
    color: #162739;
    word-break: break-word;
  }
  .label {
    display: inline-block;
    margin-top: 12px;
    margin-bottom: 6px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #64748b;
  }
  .section-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .section {
    padding: 14px;
    border-radius: 18px;
    background: linear-gradient(180deg, rgba(244, 247, 250, 0.86), rgba(248, 250, 252, 0.96));
    border: 1px solid rgba(148, 163, 184, 0.12);
  }
  .section h4 {
    margin: 0 0 8px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #526277;
  }
  .timestamp {
    margin: 8px 0 0;
    font-size: 11px;
    color: #708198;
  }
  ul {
    margin: 8px 0 0;
    padding-left: 18px;
    color: #1e293b;
  }
  li {
    margin-bottom: 8px;
    font-size: 13px;
    line-height: 1.45;
  }
  .badge {
    background: #e0e7ff;
    color: #3730a3;
    padding: 2px 8px;
    border-radius: 12px;
    font-size: 12px;
    font-weight: 600;
    margin-left: 8px;
    vertical-align: middle;
  }
  .section-title {
    margin: 16px 0 8px;
    font-size: 14px;
    font-weight: 700;
    color: #0f172a;
  }
  .raw-pitch-content {
    font-size: 13px;
    line-height: 1.55;
    color: #334155;
    background: rgba(241, 245, 249, 0.5);
    padding: 14px;
    border-radius: 12px;
    border: 1px solid rgba(148, 163, 184, 0.15);
    max-height: 620px;
    overflow-y: auto;
  }
  .raw-pitch-content .pitch-line {
    margin: 0;
  }
  .raw-pitch-content .pitch-section-line {
    color: #10233a;
  }
  .raw-pitch-content .pitch-line-break {
    height: 10px;
  }
  .assist-card {
    padding: 18px;
    border-radius: 26px;
    background:
      radial-gradient(circle at top right, rgba(255, 229, 165, 0.35), transparent 34%),
      linear-gradient(180deg, rgba(255, 252, 245, 0.98), rgba(246, 250, 255, 0.94));
    border: 1px solid rgba(191, 219, 254, 0.68);
    box-shadow:
      0 20px 48px rgba(15, 23, 42, 0.08),
      inset 0 1px 0 rgba(255, 255, 255, 0.82);
    display: grid;
    gap: 14px;
  }
  .assist-header {
    display: flex;
    gap: 14px;
    justify-content: space-between;
    align-items: flex-start;
  }
  .assist-eyebrow {
    display: inline-flex;
    padding: 5px 10px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    background: rgba(14, 116, 144, 0.1);
    color: #0f766e;
  }
  .assist-title {
    margin: 10px 0 6px;
    font-size: 20px;
    line-height: 1.1;
    letter-spacing: -0.03em;
    color: #10233a;
  }
  .assist-copy {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    color: #526277;
    max-width: 420px;
  }
  .assist-status {
    flex: 0 0 auto;
    padding: 8px 11px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .assist-status-idle {
    background: rgba(191, 219, 254, 0.42);
    color: #1d4ed8;
  }
  .assist-status-analyzing {
    background: rgba(254, 240, 138, 0.62);
    color: #92400e;
  }
  .assist-status-ready {
    background: rgba(187, 247, 208, 0.72);
    color: #166534;
  }
  .assist-status-error {
    background: rgba(254, 202, 202, 0.86);
    color: #b91c1c;
  }
  .assist-workflow {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }
  .assist-step {
    display: grid;
    grid-template-columns: 30px minmax(0, 1fr);
    gap: 10px;
    align-items: start;
    padding: 12px;
    border-radius: 18px;
    background: rgba(255, 255, 255, 0.72);
    border: 1px solid rgba(148, 163, 184, 0.16);
  }
  .assist-step-number {
    width: 30px;
    height: 30px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, rgba(15, 118, 110, 0.14), rgba(59, 130, 246, 0.18));
    color: #0f766e;
    font-size: 12px;
    font-weight: 800;
  }
  .assist-step-copy {
    display: grid;
    gap: 4px;
    color: #526277;
    font-size: 12px;
    line-height: 1.45;
  }
  .assist-step-copy strong {
    color: #10233a;
    font-size: 12px;
  }
  .assist-control-grid {
    display: grid;
    grid-template-columns: 160px minmax(0, 1fr);
    gap: 12px;
  }
  .assist-button-row {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }
  .assist-transcript-preview {
    display: grid;
    gap: 8px;
  }
  .assist-transcript-panel {
    display: block;
    max-height: 150px;
    overflow-x: auto;
    overflow-y: auto;
  }
  .assist-transcript-role {
    display: grid;
    gap: 6px;
    min-width: 0;
    padding: 10px 12px;
    border: 1px solid rgba(148, 163, 184, 0.2);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.82);
  }
  .assist-transcript-role-single {
    padding: 12px 14px;
  }
  .assist-transcript-role-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .assist-role-badge {
    display: inline-flex;
    align-items: center;
    min-height: 20px;
    padding: 0 7px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0;
    text-transform: uppercase;
  }
  .assist-role-agent {
    color: #14532d;
    background: rgba(34, 197, 94, 0.1);
    border: 1px solid rgba(34, 197, 94, 0.22);
  }
  .assist-role-client {
    color: #1d4ed8;
    background: rgba(59, 130, 246, 0.1);
    border: 1px solid rgba(59, 130, 246, 0.22);
  }
  .assist-transcript-line {
    min-height: 40px;
    margin: 0;
    color: #172033;
    font-size: 13px;
    line-height: 1.5;
    display: block;
    white-space: pre-wrap;
    word-break: break-word;
    overflow-wrap: anywhere;
  }
  .assist-transcript-line.is-empty {
    color: #7b8797;
  }
  .assist-local-audio-preview {
    display: grid;
    gap: 8px;
  }
  .assist-audio-list {
    display: grid;
    gap: 10px;
    max-height: 240px;
    overflow-y: auto;
    padding-right: 4px;
  }
  .assist-audio-item {
    display: grid;
    gap: 6px;
    padding: 10px 12px;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.72);
    border: 1px solid rgba(148, 163, 184, 0.16);
  }
  .assist-audio-label {
    color: #526277;
    font-size: 11px;
    font-weight: 700;
    line-height: 1.4;
  }
  .assist-transcript-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .assist-transcript-meta {
    font-size: 11px;
    color: #64748b;
    font-weight: 700;
  }
  .assist-recorder-row {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    align-items: center;
  }
  .assist-recorder-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 12px;
    align-items: center;
    padding: 10px 12px;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.78);
    border: 1px solid rgba(148, 163, 184, 0.16);
    color: #526277;
    font-size: 12px;
    line-height: 1.45;
  }
  .assist-audio-player {
    width: 100%;
    min-width: 0;
  }
  .assist-dot {
    width: 10px;
    height: 10px;
    border-radius: 999px;
    display: inline-block;
    flex: 0 0 auto;
  }
  .assist-dot-idle,
  .assist-dot-stopped {
    background: #94a3b8;
  }
  .assist-dot-requesting {
    background: #f59e0b;
  }
  .assist-dot-recording {
    background: #ef4444;
    box-shadow: 0 0 0 6px rgba(239, 68, 68, 0.12);
  }
  .assist-dot-paused {
    background: #f59e0b;
    box-shadow: 0 0 0 6px rgba(245, 158, 11, 0.12);
  }
  .assist-dot-error {
    background: #b91c1c;
  }
  .assist-feedback {
    display: grid;
    gap: 6px;
    padding: 10px 12px;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.78);
    border: 1px solid rgba(148, 163, 184, 0.16);
  }
  .assist-feedback-text,
  .assist-error,
  .assist-inline-meta {
    margin: 0;
    font-size: 12px;
    line-height: 1.5;
  }
  .assist-feedback-text {
    color: #5f6f84;
  }
  .assist-error {
    color: #b91c1c;
  }
  .assist-sections {
    display: grid;
    gap: 10px;
  }
  .assist-section {
    padding: 14px 0;
    border-bottom: 1px solid rgba(148, 163, 184, 0.18);
    display: grid;
    gap: 8px;
  }
  .assist-section:first-child {
    padding-top: 0;
  }
  .assist-section:last-child {
    padding-bottom: 0;
    border-bottom: 0;
  }
  .assist-block-label {
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #64748b;
  }
  .assist-block-text {
    margin: 0;
    font-size: 13px;
    line-height: 1.58;
    color: #1f2937;
  }
  .assist-list {
    margin: 0;
    padding-left: 18px;
    display: grid;
    gap: 6px;
    color: #1f2937;
  }
  .assist-list-item {
    font-size: 13px;
    line-height: 1.55;
  }
  .assist-qa-list {
    display: grid;
    gap: 10px;
  }
  .assist-qa-item {
    display: grid;
    gap: 4px;
  }
  @media (max-width: 720px) {
    .frame {
      top: 12px;
      right: 12px;
      left: 12px;
      width: auto;
      max-height: calc(100vh - 24px);
    }
    .frame.collapsed {
      left: auto;
      width: 64px;
    }
    .header {
      flex-direction: column;
    }
    .hero-grid,
    .chip-grid,
    .section-grid,
    .assist-workflow,
    .assist-control-grid {
      grid-template-columns: 1fr;
    }
    .assist-header {
      flex-direction: column;
    }
  }
`
