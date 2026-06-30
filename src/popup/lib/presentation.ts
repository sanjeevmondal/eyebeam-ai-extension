import { getLeadPresentation } from '../../shared/leadPresentation'
import type { LeadPayload, PitchPayload } from '../../shared/types'

export { getLeadPresentation }

export function getLeadIdentity(lead: LeadPayload | null): string {
  return getLeadPresentation(lead).identity
}

export function getLeadSubtitle(lead: LeadPayload | null): string {
  return getLeadPresentation(lead).subtitle
}

export function getLeadContact(lead: LeadPayload | null): string {
  return getLeadPresentation(lead).contact
}

export function getPitchPoints(pitch: PitchPayload | null): string[] {
  return pitch?.talkingPoints.slice(0, 3) ?? []
}
