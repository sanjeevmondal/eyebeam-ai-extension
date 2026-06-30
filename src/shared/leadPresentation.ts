import type { LeadPayload, PitchLeadPayload } from './types'

const WEBSITE_PATTERN =
  /(?:https?:\/\/)?(?:www\.)?(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?:\/[^\s|,;]*)?/i

const PERSONAL_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'ymail.com',
  'rocketmail.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'aol.com',
  'protonmail.com',
  'proton.me',
  'pm.me',
  'gmx.com',
  'mail.com',
  'zoho.com',
])

interface ParsedLeadFields {
  title: string
  firstName: string
  lastName: string
  address1: string
  address2: string
  address3: string
  email: string
  comments: string
}

interface WebsiteDecision {
  website: string
  source: string
}

export interface LeadPresentation {
  identity: string
  businessName: string
  subtitle: string
  contact: string
  website: string
  websiteSource: string
  sourceUrl: string
  notes: string
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim()
}

function firstNonEmpty(...values: Array<string | null | undefined>): string {
  for (const value of values) {
    const normalized = normalizeText(value)
    if (normalized) {
      return normalized
    }
  }

  return ''
}

function toTitleCase(value: string): string {
  return value
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}

function uniqueParts(values: string[]): string[] {
  const seen = new Set<string>()

  return values.filter((value) => {
    const normalized = value.toLowerCase()
    if (!normalized || seen.has(normalized)) {
      return false
    }

    seen.add(normalized)
    return true
  })
}

function normalizeDomainCandidate(value: string): string {
  let candidate = normalizeText(value).toLowerCase()

  if (!candidate) {
    return ''
  }

  if (candidate.includes('@')) {
    candidate = candidate.split('@').pop() ?? ''
  }

  candidate = candidate
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .split('?')[0]
    .split('#')[0]
    .replace(/[),.;:]+$/, '')

  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i.test(candidate)
    ? candidate
    : ''
}

function extractWebsiteCandidate(value: string): string {
  const normalized = normalizeText(value)

  for (const match of normalized.matchAll(new RegExp(WEBSITE_PATTERN.source, 'gi'))) {
    const candidate = match[0]
    const startIndex = match.index ?? 0
    const endIndex = startIndex + candidate.length
    const previousCharacter = normalized[startIndex - 1] ?? ''
    const nextCharacter = normalized[endIndex] ?? ''

    if (previousCharacter === '@' || nextCharacter === '@') {
      continue
    }

    return normalizeDomainCandidate(candidate)
  }

  return ''
}

function stripWebsiteTokens(value: string): string {
  return normalizeText(
    value
      .replace(WEBSITE_PATTERN, ' ')
      .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, ' ')
      .replace(/[|,;]+/g, ' '),
  )
}

function parseTaggedLeadFields(rawText: string): ParsedLeadFields {
  const fields: ParsedLeadFields = {
    title: '',
    firstName: '',
    lastName: '',
    address1: '',
    address2: '',
    address3: '',
    email: '',
    comments: '',
  }

  for (const segment of rawText.split('|')) {
    const match = normalizeText(segment).match(/^([^:]+):\s*(.*)$/)

    if (!match) {
      continue
    }

    const label = normalizeText(match[1]).toLowerCase()
    const value = normalizeText(match[2])

    if (label === 'title') {
      fields.title = value
    }

    if (label === 'first') {
      fields.firstName = value
    }

    if (label === 'last') {
      fields.lastName = value
    }

    if (label === 'address1') {
      fields.address1 = value
    }

    if (label === 'address2') {
      fields.address2 = value
    }

    if (label === 'address3') {
      fields.address3 = value
    }

    if (label === 'email') {
      fields.email = value
    }

    if (label === 'comments') {
      fields.comments = value
    }
  }

  return fields
}

function deriveLocationDetails(lead: LeadPayload, fields: ParsedLeadFields): {
  city: string
  state: string
  postalCode: string
} {
  const explicitCity = normalizeText(lead.city)
  const explicitState = normalizeText(lead.state)
  const explicitPostalCode = normalizeText(lead.postalCode)

  if (explicitCity || explicitState || explicitPostalCode) {
    return {
      city: explicitCity,
      state: explicitState,
      postalCode: explicitPostalCode,
    }
  }

  const addressLine = firstNonEmpty(lead.address2, fields.address2)
  const postalMatch = addressLine.match(/\b\d{5}(?:-\d{4})?\b/)
  const stateMatch = addressLine.match(/\b([A-Z]{2})\b(?:\s+\d{5}(?:-\d{4})?\b)?/)

  let city = ''
  const commaIndex = addressLine.indexOf(',')
  if (commaIndex >= 0) {
    city = normalizeText(addressLine.slice(0, commaIndex))
  } else if (stateMatch) {
    city = normalizeText(addressLine.slice(0, stateMatch.index ?? 0))
  }

  return {
    city,
    state: stateMatch ? normalizeText(stateMatch[1]) : '',
    postalCode: postalMatch ? normalizeText(postalMatch[0]) : '',
  }
}

function deriveWebsite(lead: LeadPayload, fields: ParsedLeadFields): WebsiteDecision {
  const firstNameWebsite = extractWebsiteCandidate(fields.firstName)
  if (firstNameWebsite) {
    return { website: firstNameWebsite, source: 'First name' }
  }

  const lastNameWebsite = extractWebsiteCandidate(fields.lastName)
  if (lastNameWebsite) {
    return { website: lastNameWebsite, source: 'Last name' }
  }

  const addressWebsite = extractWebsiteCandidate(firstNonEmpty(lead.address1, fields.address1))
  if (addressWebsite) {
    return { website: addressWebsite, source: 'Address 1' }
  }

  const emailDomain = normalizeDomainCandidate(fields.email || lead.email)
  if (emailDomain && !PERSONAL_EMAIL_DOMAINS.has(emailDomain)) {
    return { website: emailDomain, source: 'Email domain' }
  }

  const fallbackWebsite = normalizeDomainCandidate(lead.website) || extractWebsiteCandidate(lead.website)
  if (fallbackWebsite) {
    return { website: fallbackWebsite, source: 'Detected website' }
  }

  return { website: '', source: '' }
}

function deriveWebsiteLabel(value: string): string {
  const domain = normalizeDomainCandidate(value)
  return domain || normalizeText(value)
}

function deriveDomainCompanyValue(value: string): string {
  const domain = normalizeDomainCandidate(value)
  if (!domain) {
    return ''
  }

  const parts = domain.split('.').filter(Boolean)
  if (parts.length <= 1) {
    return domain
  }

  return parts.slice(0, -1).join('.')
}

function deriveEmailName(email: string): string {
  const localPart = normalizeText(email).split('@')[0]

  if (!localPart) {
    return ''
  }

  return toTitleCase(localPart.replace(/[._-]+/g, ' '))
}

function deriveBusinessName(lead: LeadPayload, fields: ParsedLeadFields): string {
  const company = stripWebsiteTokens(lead.company)
  if (company) {
    return company
  }

  const address2Business = stripWebsiteTokens(firstNonEmpty(lead.address2, fields.address2))
  if (address2Business) {
    return address2Business
  }

  const businessHint = [lead.address1, fields.firstName, fields.lastName, fields.address1, fields.address3]
    .map(stripWebsiteTokens)
    .find(Boolean)

  if (businessHint) {
    return businessHint
  }

  return firstNonEmpty(
    deriveEmailName(fields.email || lead.email),
    deriveWebsiteLabel(lead.website),
  )
}

function deriveIdentity(lead: LeadPayload, fields: ParsedLeadFields, businessName: string): string {
  const explicitName = stripWebsiteTokens(lead.name)
  if (explicitName) {
    return explicitName
  }

  const contactName = normalizeText(
    [fields.title, stripWebsiteTokens(fields.firstName), stripWebsiteTokens(fields.lastName)]
      .filter(Boolean)
      .join(' '),
  )

  if (contactName) {
    return contactName
  }

  if (businessName) {
    return businessName
  }

  return firstNonEmpty(
    deriveEmailName(fields.email || lead.email),
    deriveWebsiteLabel(lead.website),
  )
}

export function getLeadPresentation(lead: LeadPayload | null): LeadPresentation {
  if (!lead) {
    return {
      identity: '',
      businessName: '',
      subtitle: 'Keep the dialer page open and switch leads to trigger detection.',
      contact: '',
      website: '',
      websiteSource: 'Will check first name, last name, address 1, then email.',
      sourceUrl: '',
      notes: 'Lead notes will appear here when available.',
    }
  }

  const fields = parseTaggedLeadFields(lead.rawText)
  const websiteDecision = deriveWebsite(lead, fields)
  const businessName = deriveBusinessName(lead, fields)
  const identity = deriveIdentity(lead, fields, businessName)
  const subtitleParts = uniqueParts(
    [businessName, normalizeText(lead.title), websiteDecision.website].filter(Boolean),
  )

  return {
    identity,
    businessName,
    subtitle:
      subtitleParts.join(' • ') || 'Keep the dialer page open and switch leads to trigger detection.',
    contact: [lead.phone, lead.email].filter(Boolean).join('  •  '),
    website: websiteDecision.website,
    websiteSource:
      websiteDecision.source || 'No business domain found in first name, last name, address 1, or email.',
    sourceUrl: lead.sourceUrl,
    notes: lead.notes || 'Lead notes will appear here when available.',
  }
}

export function normalizeLeadForBusiness(lead: LeadPayload): LeadPayload {
  const presentation = getLeadPresentation(lead)

  return {
    ...lead,
    name: presentation.identity || lead.name,
    company: lead.company || presentation.businessName || presentation.identity,
    website: presentation.website || lead.website,
  }
}

export function buildPitchLeadPayload(lead: LeadPayload): PitchLeadPayload {
  const presentation = getLeadPresentation(lead)
  const fields = parseTaggedLeadFields(lead.rawText)
  const website = presentation.website || lead.website || ''
  const company = firstNonEmpty(
    stripWebsiteTokens(lead.company),
    stripWebsiteTokens(presentation.businessName),
    stripWebsiteTokens(presentation.identity),
    deriveDomainCompanyValue(lead.company),
    deriveDomainCompanyValue(presentation.businessName),
    deriveDomainCompanyValue(presentation.identity),
    deriveDomainCompanyValue(lead.website),
  )
  const location = deriveLocationDetails(lead, fields)
  const address1 = firstNonEmpty(lead.address1, fields.address1)
  const address2 = firstNonEmpty(lead.address2, fields.address2)
  const address3 = firstNonEmpty(lead.address3, fields.address3)
  const comments = firstNonEmpty(lead.comments, fields.comments, lead.notes)

  return {
    company: website ? '' : company,
    website,
    address1,
    address2,
    address3: website ? '' : address3,
    city: website ? '' : location.city,
    state: website ? '' : location.state,
    postalCode: website ? '' : location.postalCode,
    phone: website ? '' : normalizeText(lead.phone),
    email: website ? '' : normalizeText(lead.email),
    comments: website ? '' : comments,
  }
}
