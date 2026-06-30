import type { LeadPayload } from '../shared/types'

const VICIDIAL_REQUIRED_IDS = ['first_name', 'last_name', 'email', 'phone_number'] as const

const VICIDIAL_OPTIONAL_IDS = {
  title: 'title',
  firstName: 'first_name',
  lastName: 'last_name',
  address1: 'address1',
  address2: 'address2',
  address3: 'address3',
  email: 'email',
  phoneHidden: 'phone_number',
  phoneDisplay: 'phone_numberDISP',
  company: 'company_name',
  website: 'website',
  comments: 'comments',
} as const



const TRACKED_VICIDIAL_FIELD_IDS = new Set<string>(Object.values(VICIDIAL_OPTIONAL_IDS))

const ACTIVE_LEAD_SELECTORS = [
  '[data-active-lead="true"]',
  '[data-contact-active="true"]',
  '[aria-selected="true"]',
  '[aria-current="true"]',
  '.active-lead',
  '.lead-row.active',
  '.lead-card.active',
  '.contact-row.active',
  '.contact-card.active',
  '.is-active',
]

const LEAD_CONTAINER_SELECTORS = [
  '[data-lead-id]',
  '[data-contact-id]',
  '.lead-row',
  '.lead-card',
  '.contact-row',
  '.contact-card',
  '.lead-details',
  '.contact-details',
  '.customer-panel',
  '.prospect-panel',
]

const FIELD_SELECTORS = {
  name: [
    '[data-lead-name]',
    '[data-contact-name]',
    '[data-name]',
    '.lead-name',
    '.contact-name',
    'h1',
    'h2',
  ],
  company: [
    '[data-company-name]',
    '[data-business-name]',
    '[data-account-name]',
    '.company-name',
    '.business-name',
    '.account-name',
  ],
  address1: ['[data-address1]', '[data-address-line1]', '.address1', '.address-line1'],
  address2: ['[data-address2]', '[data-address-line2]', '.address2', '.address-line2'],
  title: ['[data-title]', '[data-job-title]', '.job-title', '.title'],
  phone: ['a[href^="tel:"]', '[data-phone]', '.phone', '.phone-number'],
  email: ['a[href^="mailto:"]', '[data-email]', '.email'],
  website: ['a[href^="http"]', '[data-website]', '.website'],
  notes: ['[data-notes]', '.notes', '.description', '.summary'],
} satisfies Record<
  keyof Omit<
    LeadPayload,
    'sourceUrl' | 'detectedAt' | 'rawText' | 'address3' | 'city' | 'state' | 'postalCode' | 'comments'
  >,
  string[]
>

const FIELD_LABELS = {
  name: ['name', 'lead', 'contact'],
  company: ['company', 'business', 'account'],
  address1: ['address', 'address1', 'street', 'street address'],
  address2: ['address2', 'suite', 'unit', 'city', 'state', 'zip'],
  title: ['title', 'role', 'position'],
  phone: ['phone', 'mobile', 'number'],
  email: ['email'],
  website: ['website', 'site', 'url'],
  notes: ['notes', 'summary', 'description'],
} satisfies Record<
  keyof Omit<
    LeadPayload,
    'sourceUrl' | 'detectedAt' | 'rawText' | 'address3' | 'city' | 'state' | 'postalCode' | 'comments'
  >,
  string[]
>

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim()
}

function normalizeWebsiteDomain(value: string): string {
  const normalized = normalizeText(value).toLowerCase()
  if (!normalized) {
    return ''
  }

  const candidate = normalized.includes('://') ? normalized : `https://${normalized}`

  try {
    const parsed = new URL(candidate)
    return parsed.hostname.replace(/^www\./, '')
  } catch {
    return normalized
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]
      .trim()
  }
}

function extractDomainLikeValue(value: string): string {
  const normalized = normalizeText(value)
  if (!normalized) {
    return ''
  }

  const extracted = extractWebsiteCandidate(normalized)
  if (!extracted) {
    return ''
  }

  const extractedDomain = normalizeWebsiteDomain(extracted)
  const normalizedDomain = normalizeWebsiteDomain(normalized)
  if (!extractedDomain || !normalizedDomain) {
    return ''
  }

  return extractedDomain === normalizedDomain ? extractedDomain : ''
}

function readElementText(element: Element | null): string {
  if (!element) {
    return ''
  }

  if (element instanceof HTMLAnchorElement && element.href.startsWith('tel:')) {
    return normalizeText(element.href.replace('tel:', ''))
  }

  if (element instanceof HTMLAnchorElement && element.href.startsWith('mailto:')) {
    return normalizeText(element.href.replace('mailto:', ''))
  }

  return normalizeText(element.textContent)
}

function getInputValue(id: string): string {
  const element = document.getElementById(id)

  if (!element) {
    return ''
  }

  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement
  ) {
    return normalizeText(element.value)
  }

  return readElementText(element)
}

function extractWebsiteCandidate(...values: string[]): string {
  const websitePattern =
    /https?:\/\/[^\s|,;]+|www\.[^\s|,;]+|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s|,;]*)?/gi

  for (const value of values) {
    const normalized = normalizeText(value)
    if (!normalized) {
      continue
    }

    for (const match of normalized.matchAll(websitePattern)) {
      const candidate = match[0]
      const startIndex = match.index ?? 0
      const endIndex = startIndex + candidate.length
      const previousCharacter = normalized[startIndex - 1] ?? ''
      const nextCharacter = normalized[endIndex] ?? ''

      // Ignore email-local-part fragments like "jason.miller@gmail.com" -> "jason.miller".
      if (previousCharacter === '@' || nextCharacter === '@') {
        continue
      }

      return candidate
    }
  }

  return ''
}



function hasVicidialFields(): boolean {
  return VICIDIAL_REQUIRED_IDS.some((id) => document.getElementById(id))
}

function buildVicidialLeadPayload(): LeadPayload | null {
  if (!hasVicidialFields()) {
    return null
  }

  const title = getInputValue(VICIDIAL_OPTIONAL_IDS.title)
  const firstName = getInputValue(VICIDIAL_OPTIONAL_IDS.firstName)
  const lastName = getInputValue(VICIDIAL_OPTIONAL_IDS.lastName)

  const address1 = getInputValue(VICIDIAL_OPTIONAL_IDS.address1)
  const address2 =
    getInputValue(VICIDIAL_OPTIONAL_IDS.address2)
  const address3 =
    getInputValue(VICIDIAL_OPTIONAL_IDS.address3)


  const email = getInputValue(VICIDIAL_OPTIONAL_IDS.email)


  const phone =
    getInputValue(VICIDIAL_OPTIONAL_IDS.phoneHidden) ||
    getInputValue(VICIDIAL_OPTIONAL_IDS.phoneDisplay)
  const website = extractDomainLikeValue(firstName)
  const company = website ? '' : firstName
  const comments = getInputValue(VICIDIAL_OPTIONAL_IDS.comments)
  const name = lastName ? normalizeText([title, lastName].filter(Boolean).join(' ')) : ''

  const noteParts = [
    address1 ? `Address: ${address1}` : '',
    address2 ? `Address2: ${address2}` : '',
    address3 ? `Address3: ${address3}` : '',
    website ? `Website: ${website}` : '',
    comments,
  ].filter(Boolean)

  const rawText = normalizeText(
    [
      `Title: ${title}`,
      `First: ${firstName}`,
      `Last: ${lastName}`,
      `Address1: ${address1}`,
      `Address2: ${address2}`,
      `Address3: ${address3}`,
      `Email: ${email}`,
      `Phone: ${phone}`,
      `Company: ${company}`,
      `Website: ${website}`,
      `Comments: ${comments}`,
    ].join(' | '),
  ).slice(0, 3000)

  if (!firstName && !lastName && !email && !phone) {
    return null
  }

  return {
    name,
    company,
    address1,
    address2,
    title,
    phone,
    email,
    website,
    notes: noteParts.join(' | '),
    sourceUrl: window.location.href,
    detectedAt: new Date().toISOString(),
    rawText,
  }
}

function extractBySelectors(container: ParentNode, selectors: string[]): string {
  for (const selector of selectors) {
    const text = readElementText(container.querySelector(selector))

    if (text) {
      return text
    }
  }

  return ''
}

function extractByLabels(container: ParentNode, labels: string[]): string {
  const elements = Array.from(container.querySelectorAll('div, span, p, dt, th, td, label, strong'))

  for (const element of elements) {
    const labelText = normalizeText(element.textContent).toLowerCase()

    if (!labels.some((label) => labelText === label || labelText.startsWith(`${label}:`))) {
      continue
    }

    const siblingText = readElementText(element.nextElementSibling)
    if (siblingText) {
      return siblingText
    }

    const parentText = normalizeText(element.parentElement?.textContent)
    if (parentText && parentText.toLowerCase() !== labelText) {
      return parentText.replace(element.textContent ?? '', '').trim()
    }
  }

  return ''
}

function pickLeadContainer(): Element | null {
  for (const selector of ACTIVE_LEAD_SELECTORS) {
    const activeLead = document.querySelector(selector)

    if (activeLead) {
      return activeLead
    }
  }

  for (const selector of LEAD_CONTAINER_SELECTORS) {
    const candidate = document.querySelector(selector)

    if (candidate) {
      return candidate
    }
  }

  return null
}

function buildContainerLeadPayload(container: Element): LeadPayload | null {
  const partialLead = {
    name:
      extractBySelectors(container, FIELD_SELECTORS.name) ||
      extractByLabels(container, FIELD_LABELS.name),
    company:
      extractBySelectors(container, FIELD_SELECTORS.company) ||
      extractByLabels(container, FIELD_LABELS.company),
    address1:
      extractBySelectors(container, FIELD_SELECTORS.address1) ||
      extractByLabels(container, FIELD_LABELS.address1),
    address2:
      extractBySelectors(container, FIELD_SELECTORS.address2) ||
      extractByLabels(container, FIELD_LABELS.address2),
    title:
      extractBySelectors(container, FIELD_SELECTORS.title) ||
      extractByLabels(container, FIELD_LABELS.title),
    phone:
      extractBySelectors(container, FIELD_SELECTORS.phone) ||
      extractByLabels(container, FIELD_LABELS.phone),
    email:
      extractBySelectors(container, FIELD_SELECTORS.email) ||
      extractByLabels(container, FIELD_LABELS.email),
    website:
      extractBySelectors(container, FIELD_SELECTORS.website) ||
      extractByLabels(container, FIELD_LABELS.website),
    notes:
      extractBySelectors(container, FIELD_SELECTORS.notes) ||
      extractByLabels(container, FIELD_LABELS.notes),
  }

  const rawText = normalizeText(container.textContent).slice(0, 3000)
  const hasSignal = Object.values(partialLead).some(Boolean) || rawText.length > 40

  if (!hasSignal) {
    return null
  }

  return {
    ...partialLead,
    sourceUrl: window.location.href,
    detectedAt: new Date().toISOString(),
    rawText,
  }
}

export function findActiveLead(): LeadPayload | null {
  const vicidialLead = buildVicidialLeadPayload()
  if (vicidialLead) {
    return vicidialLead
  }

  const container = pickLeadContainer()
  return container ? buildContainerLeadPayload(container) : null
}

export function createLeadFingerprint(lead: LeadPayload): string {
  const websiteDomain = normalizeWebsiteDomain(lead.website)
  if (websiteDomain) {
    return `website:${websiteDomain}`
  }

  return [
    lead.name,
    lead.company,
    lead.title,
    lead.phone,
    lead.email,
    lead.website,
    lead.notes,
    lead.rawText.slice(0, 280),
  ]
    .map((value) => value.toLowerCase())
    .join('|')
}

export function isTrackedVicidialField(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && TRACKED_VICIDIAL_FIELD_IDS.has(target.id)
}
