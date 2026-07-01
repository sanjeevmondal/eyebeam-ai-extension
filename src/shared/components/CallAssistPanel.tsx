import { useEffect, useRef, useState } from 'react'
import type { CallAssistAnalyzeResult, LeadPayload } from '../types'

interface CallAssistPanelProps {
  lead: LeadPayload | null
  showHeader?: boolean
  transcript: string
  transcriptEvents: CallAssistTranscriptPreviewEvent[]
  chunkingStatus: 'idle' | 'requesting' | 'chunking' | 'paused' | 'stopped' | 'error'
  currentCallId: string
  onStartChunking: () => void
  onStopChunking?: () => void
  onPauseToggle?: () => void
  onReset?: () => void
  onAnalyze: () => void
  isAnalyzing: boolean
  status: 'idle' | 'analyzing' | 'ready' | 'error'
  errorMessage: string
  resultMessage: string
  guidance: CallAssistAnalyzeResult | null
}

interface CallAssistTranscriptPreviewEvent {
  role: 'client' | 'agent' | 'mixed'
  text: string
  receivedAtMs: number
}

function getStatusCopy(status: CallAssistPanelProps['status']): string {
  if (status === 'analyzing') {
    return 'Analyzing chunks'
  }

  if (status === 'ready') {
    return 'Guidance ready'
  }

  if (status === 'error') {
    return 'Needs attention'
  }

  return 'Waiting for chunks'
}

export default function CallAssistPanel({
  lead,
  showHeader = true,
  transcript,
  transcriptEvents: _transcriptEvents,
  chunkingStatus,
  currentCallId,
  onStartChunking,
  onStopChunking,
  onPauseToggle,
  onReset,
  onAnalyze,
  isAnalyzing,
  status,
  errorMessage,
  resultMessage,
  guidance,
}: CallAssistPanelProps) {
  const clientQuestionsAnswers = guidance?.clientQuestionsAnswers ?? []
  const discussionSuggestions = guidance?.discussionSuggestions ?? []
  const conversationSummary = guidance?.conversationSummary
  const agentPitch = guidance?.agentPitch?.trim() ?? ''
  const canStart =
    Boolean(lead) &&
    chunkingStatus !== 'chunking' &&
    chunkingStatus !== 'paused' &&
    chunkingStatus !== 'requesting'
  const canPause = (chunkingStatus === 'chunking' || chunkingStatus === 'paused') && Boolean(onPauseToggle)
  const canStop = (chunkingStatus === 'chunking' || chunkingStatus === 'paused') && Boolean(onStopChunking)
  const canReset = chunkingStatus !== 'requesting' && Boolean(onReset)
  const canAnalyze =
    !isAnalyzing &&
    chunkingStatus !== 'requesting' &&
    Boolean(lead) &&
    Boolean(currentCallId) &&
    Boolean(transcript.trim())
  const transcriptPlaceholder = lead
    ? 'Live transcript will appear here.'
    : 'Waiting for an active lead.'
  const fullTranscript = transcript.replaceAll('...', ' ').replaceAll('\n', ' ').trim()
  const transcriptPanelRef = useRef<HTMLDivElement | null>(null)
  const [stickToBottom, setStickToBottom] = useState(true)

  useEffect(() => {
    const panel = transcriptPanelRef.current
    if (!panel || !stickToBottom) {
      return
    }

    panel.scrollTop = panel.scrollHeight
  }, [fullTranscript, stickToBottom])

  function handleTranscriptScroll(): void {
    const panel = transcriptPanelRef.current
    if (!panel) {
      return
    }

    const distanceFromBottom = panel.scrollHeight - panel.scrollTop - panel.clientHeight
    setStickToBottom(distanceFromBottom <= 16)
  }

  const startButtonLabel =
    chunkingStatus === 'requesting'
      ? 'Working...'
      : chunkingStatus === 'chunking'
        ? 'Chunking...'
        : chunkingStatus === 'paused'
          ? 'STT Paused'
          : 'Start STT'

  return (
    <section className="assist-card">
      {showHeader ? (
        <div className="assist-header">
          <div>
            <span className="assist-eyebrow">Live Call Assist</span>
            <h3 className="assist-title">Active Call Guidance</h3>
            <p className="assist-copy">
              {lead
                ? `Focused on ${lead.company || lead.name || 'the active lead'}.`
                : 'Waiting for a detected lead.'}
            </p>
          </div>
          <span className={`assist-status assist-status-${status}`}>{getStatusCopy(status)}</span>
        </div>
      ) : null}

      <div className="assist-button-row">
        <button
          type="button"
          className={chunkingStatus === 'chunking' ? 'secondary-button is-active' : 'secondary-button'}
          disabled={!canStart}
          onClick={onStartChunking}
        >
          {startButtonLabel}
        </button>
        <button
          type="button"
          className={chunkingStatus === 'paused' ? 'secondary-button is-paused' : 'secondary-button'}
          disabled={!canPause}
          onClick={onPauseToggle}
        >
          {chunkingStatus === 'paused' ? 'Resume STT' : 'Pause STT'}
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={!canReset}
          onClick={onReset}
        >
          Reset STT
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={!canStop}
          onClick={onStopChunking}
        >
          Stop STT
        </button>
        <button
          type="button"
          className="primary-button"
          disabled={!canAnalyze}
          onClick={onAnalyze}
        >
          {isAnalyzing ? 'Analyzing...' : 'Analyze'}
        </button>
      </div>

      <div className="assist-transcript-preview">
        <div className="assist-transcript-header">
          <span className="assist-block-label">Conversation</span>
        </div>
        <div
          ref={transcriptPanelRef}
          className="assist-transcript-panel"
          aria-label="Full conversation transcript"
          onScroll={handleTranscriptScroll}
        >
          <div className="assist-transcript-role assist-transcript-role-single">
            <p className={fullTranscript ? 'assist-transcript-line' : 'assist-transcript-line is-empty'}>
              {fullTranscript || transcriptPlaceholder}
            </p>
          </div>
        </div>
      </div>

      {resultMessage || errorMessage ? (
        <div className="assist-feedback">
          {resultMessage ? <p className="assist-feedback-text">{resultMessage}</p> : null}
          {errorMessage ? <p className="assist-error">{errorMessage}</p> : null}
        </div>
      ) : null}

      <div className="assist-sections">
        <article className="assist-section">
          <span className="assist-block-label">Agent Pitch</span>
          <p className="assist-block-text">
            {agentPitch || 'Gemini will place a short live-call pitch here after Analyze completes.'}
          </p>
        </article>

        <article className="assist-section">
          <span className="assist-block-label">Client Conversation Summary</span>
          <p className="assist-block-text">
            {conversationSummary?.summary?.trim() || 'The analyzed call summary will appear here after Analyze completes.'}
          </p>
          {conversationSummary?.points?.length ? (
            <ul className="assist-list">
              {conversationSummary.points.map((point, index) => (
                <li key={`${point}-${index}`} className="assist-list-item">{point}</li>
              ))}
            </ul>
          ) : null}
        </article>

        <article className="assist-section">
          <span className="assist-block-label">Client Questions And Answers</span>
          {clientQuestionsAnswers.length ? (
            <div className="assist-qa-list">
              {clientQuestionsAnswers.map((item, index) => (
                <div key={`${item.question}-${index}`} className="assist-qa-item">
                  <p className="assist-block-text">{item.question}</p>
                  <p className="assist-inline-meta"><strong>Answer:</strong> {item.answer}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="assist-block-text">
              Client questions with suggested answers will appear here if they are present in the analyzed conversation.
            </p>
          )}
        </article>

        <article className="assist-section">
          <span className="assist-block-label">Discussion Suggestions</span>
          {discussionSuggestions.length ? (
            <ul className="assist-list">
              {discussionSuggestions.map((item, index) => (
                <li key={`${item}-${index}`} className="assist-list-item">{item}</li>
              ))}
            </ul>
          ) : (
            <p className="assist-block-text">
              The next-step discussion suggestions will appear here after the chunked call is analyzed.
            </p>
          )}
        </article>
      </div>

    </section>
  )
}
