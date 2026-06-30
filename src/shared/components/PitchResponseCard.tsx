import type { ReactNode } from 'react'

interface PitchResponseCardProps {
  pitch: string | null
  emptyMessage: string
  title?: string
  showTitle?: boolean
  containerClassName?: string
  badgeClassName?: string
  messageClassName?: string
  contentClassName?: string
  footer?: ReactNode
}

function renderPitchLine(line: string, index: number) {
  const trimmed = line.trim()
  if (!trimmed) {
    return <div key={`space-${index}`} className="pitch-line-break" aria-hidden="true" />
  }

  if (/^\d+\.\s+/.test(trimmed)) {
    return (
      <p key={index} className="pitch-line pitch-section-line">
        <strong>{trimmed}</strong>
      </p>
    )
  }

  const labelMatch = trimmed.match(/^([^:]+):\s*(.*)$/)
  if (labelMatch) {
    const [, label, value] = labelMatch
    return (
      <p key={index} className="pitch-line">
        <strong>{label}:</strong>
        {value ? ` ${value}` : ''}
      </p>
    )
  }

  return (
    <p key={index} className="pitch-line">
      {trimmed}
    </p>
  )
}

export default function PitchResponseCard({
  pitch,
  emptyMessage,
  title = 'Generated Response',
  showTitle = true,
  containerClassName,
  badgeClassName,
  messageClassName,
  contentClassName,
  footer,
}: PitchResponseCardProps) {
  return (
    <div className={containerClassName}>
      {showTitle ? (
        <h3>
          {title}
          {pitch ? <span className={badgeClassName}>Raw</span> : null}
        </h3>
      ) : null}
      {pitch ? (
        <div className={contentClassName}>{pitch.split(/\r?\n/).map(renderPitchLine)}</div>
      ) : (
        <p className={messageClassName}>{emptyMessage}</p>
      )}
      {footer}
    </div>
  )
}
