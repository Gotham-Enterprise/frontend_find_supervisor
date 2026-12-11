/**
 * Public (unauthenticated) top-states data for the footer links.
 *
 * Uses native fetch (not the auth-cookie axios client) so it can be called
 * from server components. Returns only states that actually have publicly
 * visible members — empty arrays mean no state links should be shown.
 *
 * Backend endpoint:
 *  - GET /supervision/public/top-states?limit=N
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:5000/api'

export interface TopStateEntry {
  /** Two-letter state abbreviation, e.g. "CA". */
  state: string
  count: number
}

export interface PublicTopStates {
  supervisors: TopStateEntry[]
  /** Primary Medical Directors (absent on older backends → []). */
  medicalDirectors: TopStateEntry[]
  /** Primary Preceptors (absent on older backends → []). */
  preceptors: TopStateEntry[]
  /** Licensed supervisees (students excluded on newer backends). */
  supervisees: TopStateEntry[]
  /** Students who need a Preceptor (absent on older backends → []). */
  preceptees: TopStateEntry[]
}

const EMPTY_TOP_STATES: PublicTopStates = {
  supervisors: [],
  medicalDirectors: [],
  preceptors: [],
  supervisees: [],
  preceptees: [],
}

function parseEntries(raw: unknown): TopStateEntry[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((entry) => {
      const row = entry as Record<string, unknown>
      return { state: String(row.state ?? ''), count: Number(row.count ?? 0) }
    })
    .filter((entry) => entry.state && entry.count > 0)
}

/**
 * Fetches the states with the most publicly visible Supervisors, Medical
 * Directors, Preceptors, Supervisees, and Preceptees. Returns empty lists on any error — never throws.
 */
export async function fetchPublicTopStates(limit = 4): Promise<PublicTopStates> {
  try {
    const res = await fetch(`${API_BASE_URL}/supervision/public/top-states?limit=${limit}`, {
      next: { revalidate: 3600 }, // ISR: revalidate every hour
      headers: { Accept: 'application/json' },
    })

    if (!res.ok) {
      console.warn(`[public-top-states] Returned ${res.status}`)
      return { ...EMPTY_TOP_STATES }
    }

    const json = (await res.json()) as {
      success?: boolean
      data?: {
        supervisors?: unknown
        medicalDirectors?: unknown
        preceptors?: unknown
        supervisees?: unknown
        preceptees?: unknown
      }
    }

    return {
      supervisors: parseEntries(json.data?.supervisors),
      medicalDirectors: parseEntries(json.data?.medicalDirectors),
      preceptors: parseEntries(json.data?.preceptors),
      supervisees: parseEntries(json.data?.supervisees),
      preceptees: parseEntries(json.data?.preceptees),
    }
  } catch (err) {
    console.error('[public-top-states] fetchPublicTopStates error:', err)
    return { ...EMPTY_TOP_STATES }
  }
}
