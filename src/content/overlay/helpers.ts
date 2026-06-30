import type { CallAssistAnalyzeRequest, LeadPayload } from '../../shared/types'
import type { OverlayDragPosition, OverlayState, OverlayStatus } from './state'

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function getOverlayFrameStyle(
  state: OverlayState,
  dragPosition: OverlayDragPosition | null,
) {
  if (!state.collapsed || !dragPosition) {
    return undefined
  }

  return {
    top: dragPosition.top,
    left: dragPosition.left,
    right: 'auto',
  }
}

export function getStatusLabel(status: OverlayStatus): string {
  if (status === 'loading') {
    return 'building'
  }

  if (status === 'ready') {
    return 'ready'
  }

  if (status === 'error') {
    return 'error'
  }

  return 'watching'
}

export function getFrameClassName(collapsed: boolean): string {
  return collapsed ? 'frame collapsed' : 'frame'
}

export function getAutoFetchClassName(enabled: boolean): string {
  return enabled ? 'secondary-button is-active' : 'secondary-button is-inactive'
}

export function getCallAssistStatusLabel(status: OverlayState['callAssistStatus']): string {
  if (status === 'analyzing') {
    return 'Analyzing'
  }

  if (status === 'ready') {
    return 'Ready'
  }

  if (status === 'error') {
    return 'Error'
  }

  return 'Idle'
}

export function buildLeadKey(lead: LeadPayload | null): string {
  if (!lead) {
    return ''
  }

  return [lead.company, lead.name, lead.phone, lead.email, lead.sourceUrl].join('|')
}

export function buildLeadSnapshot(lead: LeadPayload | null): LeadPayload | null {
  if (!lead) {
    return null
  }

  return { ...lead }
}

export function buildLeadFallback(): LeadPayload {
  return {
    name: '',
    company: '',
    address1: '',
    address2: '',
    title: '',
    phone: '',
    email: '',
    website: '',
    notes: '',
    sourceUrl: '',
    detectedAt: '',
    rawText: '',
  }
}

export function buildLeadId(lead: LeadPayload | null): string {
  return [lead?.company, lead?.name, lead?.phone].filter(Boolean).join('-') || 'unknown-lead'
}

export function buildCallAssistCallId(lead: LeadPayload | null, userId = ''): string {
  const base = buildLeadKey(lead) || 'manual-call'
  const safeBase = base.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '')
  const safeUserId = userId.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '')
  const uniqueId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  return `${safeUserId || 'agent'}-${safeBase || 'manual-call'}-${uniqueId}`
}

function extractDomainName(value: string): string {
  const cleaned = value.trim()
  if (!cleaned) {
    return ''
  }

  try {
    const normalized = cleaned.includes('://') ? cleaned : `https://${cleaned}`
    return new URL(normalized).hostname.replace(/^www\./, '')
  } catch {
    return cleaned.replace(/^www\./, '')
  }
}

function normalizeTranscriptText(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function joinTranscriptParts(parts: string[]): string {
  const cleanedParts = parts.map(normalizeTranscriptText).filter(Boolean)
  if (!cleanedParts.length) {
    return ''
  }

  return cleanedParts.slice(1).reduce((combined, part) => {
    const startsWithLowercase = /^[^a-zA-Z]*[a-z]/.test(part)
    if (combined.endsWith('.') && startsWithLowercase) {
      return `${combined.slice(0, -1)} ${part}`
    }

    return `${combined} ${part}`
  }, cleanedParts[0]).trim()
}

export function buildCallAssistRequest(state: OverlayState): CallAssistAnalyzeRequest {
  const lead = state.callAssistLeadSnapshot ?? state.lead ?? buildLeadFallback()
  const cutoffMs = Date.now() - 3 * 60 * 1000
  const recentEvents = state.callAssistTranscriptEvents.filter((event) => event.receivedAtMs >= cutoffMs)
  const clientTranscriptParts = recentEvents
    .filter((event) => event.role === 'client')
    .map((event) => event.text)
  const clientTranscript = joinTranscriptParts(clientTranscriptParts)
  const mixedTranscriptParts = recentEvents
    .filter((event) => event.role === 'mixed')
    .map((event) => event.text)
  const mixedTranscript = joinTranscriptParts(mixedTranscriptParts)
  const transcript = [clientTranscript && `Client Speech:\n${clientTranscript}`, mixedTranscript]
    .filter(Boolean)
    .join('\n\n')
    .trim() || state.callAssistTranscript.trim()

  return {
    domainName: extractDomainName(lead.website || lead.sourceUrl),
    transcript,
    clientTranscript,
    callId: state.callAssistCallId || buildCallAssistCallId(lead, state.authUserId || state.loginUserId),
    agentId: state.authUserId || state.loginUserId,
  }
}

export function isCaptureActive(status: OverlayState['callAssistRecordingStatus']): boolean {
  return status === 'recording' || status === 'paused' || status === 'requesting'
}
