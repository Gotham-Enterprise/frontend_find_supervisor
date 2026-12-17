/**
 * Route classification helpers for robots.ts and noindex logic.
 * Add new private route prefixes here as the app grows.
 */

/** Prefixes that must NEVER be indexed (auth-required, user-private). */
export const PRIVATE_ROUTE_PREFIXES = [
  '/dashboard',
  '/settings',
  '/messages',
  '/billing',
  '/checkout',
  '/subscription',
  '/supervisee',
  '/supervisor/dashboard',
  '/my-profile',
  '/hired-supervisors',
  '/hired-preceptors',
  '/find-preceptors',
  '/supervision-requests',
  '/supervisees',
  '/preceptees',
  '/reviews',
  '/verification-guide',
  '/user/',
  '/api/',
] as const

/** Auth flow routes — noindex (search engines shouldn't index login/signup). */
export const AUTH_ROUTE_PREFIXES = [
  '/login',
  '/signup',
  '/forgot-email',
  '/forgot-password',
  '/reset-password',
  '/email-verification',
] as const

/** Public routes that SHOULD be indexed. */
export const PUBLIC_INDEXABLE_ROUTES = [
  '/',
  '/supervisors',
  '/medical-directors',
  '/preceptors',
  '/browse-supervisees',
  '/contact',
  '/contact-us',
] as const

/** Returns true if the given pathname belongs to a private/auth-only section. */
export function isPrivateRoute(pathname: string): boolean {
  return PRIVATE_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix))
}

/** Returns true if the given pathname is an auth flow page (login, signup, etc.). */
export function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix))
}

// ---------------------------------------------------------------------------
// US state slug / abbreviation maps (used for pSEO pages)
// ---------------------------------------------------------------------------

export const US_STATES: Record<string, string> = {
  alabama: 'AL',
  alaska: 'AK',
  arizona: 'AZ',
  arkansas: 'AR',
  california: 'CA',
  colorado: 'CO',
  connecticut: 'CT',
  delaware: 'DE',
  florida: 'FL',
  georgia: 'GA',
  hawaii: 'HI',
  idaho: 'ID',
  illinois: 'IL',
  indiana: 'IN',
  iowa: 'IA',
  kansas: 'KS',
  kentucky: 'KY',
  louisiana: 'LA',
  maine: 'ME',
  maryland: 'MD',
  massachusetts: 'MA',
  michigan: 'MI',
  minnesota: 'MN',
  mississippi: 'MS',
  missouri: 'MO',
  montana: 'MT',
  nebraska: 'NE',
  nevada: 'NV',
  'new-hampshire': 'NH',
  'new-jersey': 'NJ',
  'new-mexico': 'NM',
  'new-york': 'NY',
  'north-carolina': 'NC',
  'north-dakota': 'ND',
  ohio: 'OH',
  oklahoma: 'OK',
  oregon: 'OR',
  pennsylvania: 'PA',
  'rhode-island': 'RI',
  'south-carolina': 'SC',
  'south-dakota': 'SD',
  tennessee: 'TN',
  texas: 'TX',
  utah: 'UT',
  vermont: 'VT',
  virginia: 'VA',
  washington: 'WA',
  'west-virginia': 'WV',
  wisconsin: 'WI',
  wyoming: 'WY',
  'district-of-columbia': 'DC',
}

/** Highest-traffic states, featured first in the "Browse by State" sections. */
export const TOP_STATE_SLUGS = [
  'california',
  'texas',
  'florida',
  'new-york',
  'pennsylvania',
  'illinois',
  'ohio',
  'georgia',
  'north-carolina',
  'virginia',
  'washington',
  'colorado',
  'arizona',
  'massachusetts',
  'maryland',
  'michigan',
  'tennessee',
  'indiana',
  'missouri',
  'minnesota',
]

/** Reverse map: abbreviation → slug (e.g. "CA" → "california"). Built once at module load. */
export const STATE_ABBREVIATION_TO_SLUG: Record<string, string> = Object.fromEntries(
  Object.entries(US_STATES).map(([slug, abbr]) => [abbr, slug]),
)

/**
 * Converts a 2-letter state abbreviation to its URL slug.
 * e.g. "CA" → "california", "NY" → "new-york"
 * Returns null if the abbreviation is unknown.
 */
export function stateAbbreviationToSlug(abbreviation: string): string | null {
  return STATE_ABBREVIATION_TO_SLUG[abbreviation.toUpperCase()] ?? null
}

/**
 * Converts a stored state value — abbreviation ("CA") or full name ("California") —
 * to its URL slug. Returns null if it is not a recognized US state.
 */
export function stateValueToSlug(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const fromAbbreviation = stateAbbreviationToSlug(trimmed)
  if (fromAbbreviation) return fromAbbreviation
  const slug = trimmed.toLowerCase().replace(/\s+/g, '-')
  return isValidStateSlug(slug) ? slug : null
}

/**
 * State slug for a public profile URL (/supervisors/[state]/[id],
 * /browse-supervisees/[state]/[id]) when no state page context applies.
 * `states` is what the browse state pages filter on: licensed states for
 * supervisors, the states a supervisee needs supervision in for supervisees.
 * The URL state is always one of those (so the profile is listed on that state
 * page), preferring the supervisee's own license state, then the home state
 * (matching the location shown), then the first listed state. The home state
 * alone is the last resort. Returns null when nothing resolves to a known state.
 */
export function profileStateSlug(
  homeState: string | null | undefined,
  states: string[],
  licenseState?: string | null,
): string | null {
  const homeSlug = homeState ? stateValueToSlug(homeState) : null
  const licenseSlug = licenseState ? stateValueToSlug(licenseState) : null
  const stateSlugs = states.map(stateValueToSlug).filter((slug): slug is string => slug !== null)
  if (licenseSlug && stateSlugs.includes(licenseSlug)) return licenseSlug
  if (homeSlug && stateSlugs.includes(homeSlug)) return homeSlug
  return stateSlugs[0] ?? homeSlug
}

/** Returns true if the string looks like a UUID (supervisor ID). */
export function isUUID(str: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str)
}

/** Converts a slug like "new-york" to a display name like "New York". */
export function stateSlugToDisplayName(slug: string): string {
  return (
    slug
      .split('-')
      // "district-of-columbia" → "District of Columbia"
      .map((word, i) =>
        i > 0 && word === 'of' ? word : word.charAt(0).toUpperCase() + word.slice(1),
      )
      .join(' ')
  )
}

/** Converts a slug to its 2-letter abbreviation, or null if unknown. */
export function stateSlugToAbbreviation(slug: string): string | null {
  return US_STATES[slug.toLowerCase()] ?? null
}

/**
 * Converts a 2-letter abbreviation to a full display name.
 * e.g. "CA" → "California", "NY" → "New York"
 * Returns the abbreviation unchanged if unknown.
 */
export function stateAbbreviationToDisplayName(abbreviation: string): string {
  const slug = STATE_ABBREVIATION_TO_SLUG[abbreviation.toUpperCase()]
  return slug ? stateSlugToDisplayName(slug) : abbreviation
}

/** Returns true if the slug corresponds to a valid US state. */
export function isValidStateSlug(slug: string): boolean {
  return slug.toLowerCase() in US_STATES
}

// ---------------------------------------------------------------------------
// License type slugs (pSEO)
// ---------------------------------------------------------------------------

/** Maps URL slugs to human-readable license type labels. */
export const LICENSE_TYPE_SLUGS: Record<string, string> = {
  lcsw: 'LCSW',
  lmft: 'LMFT',
  lpc: 'LPC',
  lmhc: 'LMHC',
  lpcc: 'LPCC',
  lcpc: 'LCPC',
  lmsw: 'LMSW',
  mft: 'MFT',
  mhc: 'MHC',
  mft_associate: 'MFT Associate',
  acsw: 'ACSW',
  lpc_associate: 'LPC Associate',
  lcsw_associate: 'LCSW Associate',
  lmhc_associate: 'LMHC Associate',
  licensed_psychologist: 'Licensed Psychologist',
  licensed_clinical_psychologist: 'Licensed Clinical Psychologist',
  licensed_counselor: 'Licensed Counselor',
}

/** Converts a license slug to its display label. Returns the uppercased slug as fallback. */
export function licenseSlugToLabel(slug: string): string {
  return LICENSE_TYPE_SLUGS[slug.toLowerCase()] ?? slug.toUpperCase().replace(/-/g, ' ')
}

/** Returns true if the slug is a known license type. */
export function isValidLicenseSlug(slug: string): boolean {
  return slug.toLowerCase() in LICENSE_TYPE_SLUGS
}

/**
 * Highest-value license type slugs for pSEO state pages.
 * These drive the quick-link nav on /supervisors/[state] pages.
 */
export const TOP_LICENSE_SLUGS_FOR_STATE = [
  'lcsw',
  'lmft',
  'lpc',
  'lmhc',
  'lpcc',
  'lcpc',
  'lmsw',
] as const

export type TopLicenseSlug = (typeof TOP_LICENSE_SLUGS_FOR_STATE)[number]

// ---------------------------------------------------------------------------
// Supervisor type slugs (pSEO + URL query params)
// ---------------------------------------------------------------------------

export const SUPERVISORS_PATH = '/supervisors'
export const MEDICAL_DIRECTORS_PATH = '/medical-directors'
/** Preceptors (clinical placements for students) have their own directory, like Medical Directors. */
export const PRECEPTORS_PATH = '/preceptors'

/**
 * /preceptors?discipline=<slug> → preceptor occupation name (the PRECEPTOR
 * supervisor-type hierarchy; keep in sync with PRECEPTOR_OCCUPATIONS).
 */
export const PRECEPTOR_DISCIPLINE_SLUG_MAP: Record<string, string> = {
  'nurse-practitioner': 'Nurse Practitioner',
  physician: 'Physician',
  'physical-therapist': 'Physical Therapist',
  pharmacist: 'Pharmacist',
  dentist: 'Dentist',
  'occupational-therapist': 'Occupational Therapist',
  'speech-language-pathologist': 'Speech Language Pathologist',
}

/**
 * Maps URL query param values to the supervisor type name stored on profiles.
 * Used to convert /supervisors?type=collaborating-physician → filter value.
 */
export const SUPERVISOR_TYPE_QUERY_MAP: Record<string, string> = {
  'mental-health-counselor': 'Mental Health Counselors',
  'collaborating-physician': 'Collaborating Physician',
  'supervising-physician': 'Supervising Physician',
}

/**
 * `/supervisors?type=` values that narrow to ONE occupation inside a
 * supervisor type rather than a whole type. BCBA supervisors live under the
 * Mental Health Counselors type (they only work with BCaBA / RBT supervisees),
 * so they get their own entry in the public filter.
 */
export const SUPERVISOR_OCCUPATION_QUERY_MAP: Record<
  string,
  { label: string; supervisorType: string; supervisorOccupation: string }
> = {
  'bcba-supervisor': {
    label: 'BCBA Supervisors',
    supervisorType: 'Mental Health Counselors',
    // Keep in sync with BEHAVIOR_ANALYST_SUPERVISOR_OCCUPATION (supervisee-eligibility.ts).
    supervisorOccupation: 'Board Certified Behavior Analyst Supervisors',
  },
}

/** Options of the public Supervisor type filter, in display order. */
export const SUPERVISOR_TYPE_FILTER_OPTIONS: Array<{ label: string; value: string }> = [
  {
    label: SUPERVISOR_TYPE_QUERY_MAP['mental-health-counselor']!,
    value: 'mental-health-counselor',
  },
  ...Object.entries(SUPERVISOR_OCCUPATION_QUERY_MAP).map(([value, { label }]) => ({
    label,
    value,
  })),
  ...Object.entries(SUPERVISOR_TYPE_QUERY_MAP)
    .filter(([slug]) => slug !== 'mental-health-counselor')
    .map(([slug, name]) => ({ label: name, value: slug })),
]

/** Display label of a public `type` filter value, or null when it is unknown. */
export function supervisorTypeFilterLabel(type: string | undefined): string | null {
  if (!type) return null
  return SUPERVISOR_TYPE_QUERY_MAP[type] ?? SUPERVISOR_OCCUPATION_QUERY_MAP[type]?.label ?? null
}

/**
 * Legacy `/supervisors?type=medical-director` value. Medical Directors have
 * their own directory now, so this param permanently redirects there.
 */
export const LEGACY_MEDICAL_DIRECTOR_TYPE_QUERY = 'medical-director'

/** Reverse map: supervisor type name → URL slug. */
export const SUPERVISOR_TYPE_TO_SLUG: Record<string, string> = Object.fromEntries(
  Object.entries(SUPERVISOR_TYPE_QUERY_MAP).map(([slug, name]) => [name, slug]),
)

/**
 * Supervisor type slugs for pSEO pages under /supervisors/[state]/[typeSlug].
 * Used in sitemap generation and the supervisor type section on /supervisors.
 */
export const SUPERVISOR_TYPE_PAGE_SLUGS = [
  'mental-health-counselor-supervisors',
  'collaborating-physicians',
  'supervising-physicians',
] as const

/**
 * Legacy `/supervisors/[state]/medical-directors` slug — permanently redirects
 * to `/medical-directors/[state]`.
 */
export const LEGACY_MEDICAL_DIRECTOR_TYPE_PAGE_SLUG = 'medical-directors'

export type SupervisorTypePageSlug = (typeof SUPERVISOR_TYPE_PAGE_SLUGS)[number]

/** Maps pSEO type page slugs to supervisor type names. */
export const SUPERVISOR_TYPE_PAGE_SLUG_MAP: Record<SupervisorTypePageSlug, string> = {
  'mental-health-counselor-supervisors': 'Mental Health Counselors',
  'collaborating-physicians': 'Collaborating Physician',
  'supervising-physicians': 'Supervising Physician',
}

/** Returns true if the slug is a known supervisor-type pSEO slug. */
export function isValidSupervisorTypeSlug(slug: string): slug is SupervisorTypePageSlug {
  return (SUPERVISOR_TYPE_PAGE_SLUGS as readonly string[]).includes(slug)
}

/**
 * Supervisor type display cards for the /supervisors index page.
 * Each entry links to /supervisors filtered by type via URL query param.
 */
export const SUPERVISOR_TYPE_SLUGS: Array<{
  slug: string
  label: string
  description: string
  href: string
}> = [
  {
    slug: 'mental-health-counselor',
    label: 'Mental Health Counselor Supervisors',
    description: 'For LCSWs, LMFTs, LPCs, LMHCs, and other Mental Health Professionals.',
    href: '/supervisors?type=mental-health-counselor',
  },
  {
    slug: 'collaborating-physician',
    label: 'Collaborating Physicians',
    description: 'For Nurse Practitioners seeking Physician collaboration agreements.',
    href: '/supervisors?type=collaborating-physician',
  },
  {
    slug: 'supervising-physician',
    label: 'Supervising Physicians',
    description: 'For Physician Assistants seeking Physician supervision.',
    href: '/supervisors?type=supervising-physician',
  },
  {
    slug: 'medical-director',
    label: 'Medical Directors',
    description: 'For med spas, clinics, and practices that need an MD or DO Medical Director.',
    href: MEDICAL_DIRECTORS_PATH,
  },
  {
    slug: 'preceptor',
    label: 'Preceptors',
    description: 'For NP, PA, PT, dental, OT, SLP, and pharmacy students who need clinical hours.',
    href: PRECEPTORS_PATH,
  },
]

// ---------------------------------------------------------------------------
// Public directory paths + canonical profile URLs
// ---------------------------------------------------------------------------

/** Public directory roots. A profile's directory follows its PRIMARY type. */
export type PublicDirectoryPath =
  | typeof SUPERVISORS_PATH
  | typeof MEDICAL_DIRECTORS_PATH
  | typeof PRECEPTORS_PATH

/**
 * Canonical public profile path: /[directory]/[stateSlug]/[id] (state from
 * profileStateSlug), or the /[directory]/profile/[id] resolver when no state
 * slug can be derived.
 */
export function publicProfilePath(
  directory: PublicDirectoryPath,
  supervisor: { id: string; state: string; stateOfLicensure?: string[] },
  stateSlug?: string,
): string {
  const resolvedStateSlug =
    stateSlug ?? profileStateSlug(supervisor.state, supervisor.stateOfLicensure ?? [])
  return resolvedStateSlug
    ? `${directory}/${resolvedStateSlug}/${supervisor.id}`
    : `${directory}/profile/${supervisor.id}`
}
