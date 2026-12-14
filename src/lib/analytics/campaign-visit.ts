import { apiClient } from '@/lib/api/client'

/** Campaign parameters in a landing URL and the API field each one maps to. */
const CAMPAIGN_PARAMS = {
  utm_source: 'utmSource',
  utm_medium: 'utmMedium',
  utm_campaign: 'utmCampaign',
  utm_content: 'utmContent',
  utm_term: 'utmTerm',
  gclid: 'gclid',
  gbraid: 'gbraid',
  wbraid: 'wbraid',
  fbclid: 'fbclid',
  ttclid: 'ttclid',
} as const

/** Campaign values in a query string, or null when there are none. */
export function readCampaignParams(search: string): Record<string, string> | null {
  const query = new URLSearchParams(search)
  const params: Record<string, string> = {}
  for (const [param, field] of Object.entries(CAMPAIGN_PARAMS)) {
    const value = query.get(param)?.trim()
    if (value) params[field] = value
  }
  return Object.keys(params).length > 0 ? params : null
}

/** Whether the visitor arrived by a link on another site, search engines included. */
function cameFromAnotherSite(): boolean {
  const { referrer } = document
  return URL.canParse(referrer) && new URL(referrer).host !== window.location.host
}

/**
 * Reports a landing from a campaign, a search engine or another site so a later
 * signup shows its source in admin. The API remembers the visitor in an httpOnly
 * cookie and reads it back on registration, so the signup forms don't need to
 * send anything.
 */
export async function recordCampaignVisit(): Promise<void> {
  const params = readCampaignParams(window.location.search)
  if (!params && !cameFromAnotherSite()) return
  try {
    await apiClient.post('/supervision/campaign-visits', {
      ...params,
      landingPath: window.location.pathname,
      referrer: document.referrer,
    })
  } catch {
    // Tracking only: the visit goes on and the signup counts as Direct.
  }
}
