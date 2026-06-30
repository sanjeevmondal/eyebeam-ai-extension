import type { GeminiResponse } from './types'

export function formatGeminiResponse(response: GeminiResponse): string {
  const salesAngle1 = response.sales_angles[0] ?? { title: '', description: '' }
  const salesAngle2 = response.sales_angles[1] ?? { title: '', description: '' }

  return [
    '1. Pitch',
    response.pitch,
    '',
    '2. Digital Presence Check',
    '',
    `Exact domain checked: ${response.digital_presence_check.exact_domain_checked}`,
    `Business-name search: ${response.digital_presence_check.business_name_search}`,
    `Industry type: ${response.digital_presence_check.industry_type}`,
    `Website: ${response.digital_presence_check.website}`,
    `Website page issue: ${response.digital_presence_check.website_page_issue}`,
    `Domain age: ${response.digital_presence_check.domain_age}`,
    `Mobile app: ${response.digital_presence_check.mobile_app}`,
    `Website design: ${response.digital_presence_check.website_design}`,
    `Google and social media presence: ${response.digital_presence_check.google_and_social_media_presence}`,
    `Ads: ${response.digital_presence_check.ads}`,
    `Website CMS / Technology: ${response.digital_presence_check.website_cms_or_technology}`,
    `Bot opportunity: ${response.digital_presence_check.bot_opportunity}`,
    '',
    '3. 2 Best Sales Angles',
    '',
    'Sales Angle 1:',
    `Title: ${salesAngle1.title}`,
    `Description: ${salesAngle1.description}`,
    'Sales Angle 2:',
    `Title: ${salesAngle2.title}`,
    `Description: ${salesAngle2.description}`,
    '',
    '4. Case Study:',
    '',
    'Client Requirement:',
    response.case_study.client_requirement,
    'How We Solved It:',
    response.case_study.how_we_solved_it,
  ].join('\n')
}
