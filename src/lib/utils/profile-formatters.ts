import type { SelectOption } from '@/lib/api/options'
import { SUPERVISOR_TYPE_QUERY_MAP } from '@/lib/seo/routes'
import { formatUSPhoneForDisplay } from '@/lib/utils/phone'
import {
  isMedicalDirectorType,
  isPreceptorType,
  supervisionTypeDisplayLabel,
} from '@/lib/utils/supervisee-eligibility'

// ─── Display name ──────────────────────────────────────────────────────────────

/** Prefer fullName, then firstName + lastName, then userName, then fallback. */
export function formatDisplayName(user: {
  fullName?: string | null
  firstName?: string | null
  lastName?: string | null
  userName?: string | null
}): string {
  if (user.fullName?.trim()) return user.fullName.trim()
  const composed = [user.firstName, user.lastName].filter(Boolean).join(' ').trim()
  if (composed) return composed
  if (user.userName?.trim()) return user.userName.trim()
  return 'Unknown'
}

/**
 * Appends post-nominal credentials to a display name, e.g.
 * ("Jane Smith", "Ph.D., NCC") → "Jane Smith, Ph.D., NCC".
 * No comma is added when either part is empty or whitespace-only.
 */
export function formatNameWithCredentials(
  name: string | null | undefined,
  credentials: string | null | undefined,
): string {
  const n = name?.trim() ?? ''
  const c = credentials?.trim() ?? ''
  if (!n) return c
  if (!c) return n
  return `${n}, ${c}`
}

/**
 * Pairs a credential with its state of licensure, e.g. ("AMFT", "TX") → "AMFT (TX)" —
 * the US convention used across the app (same style as supervisor "LPC-S (AL)").
 * Falls back to whichever part is present.
 */
export function formatCredentialWithState(
  credential: string | null | undefined,
  licensureState: string | null | undefined,
): string {
  const c = credential?.trim() ?? ''
  const s = licensureState?.trim() ?? ''
  if (!c) return s
  if (!s) return c
  return `${c} (${s})`
}

/** Leading titles that are not a first name: "Dr. Julie Robinson" → "Dr. Julie R", never "Dr. R". */
const HONORIFICS = new Set([
  'dr',
  'mr',
  'mrs',
  'ms',
  'mx',
  'miss',
  'prof',
  'rev',
  'fr',
  'sr',
  'hon',
])
/** Trailing generational suffixes that are not surnames: "Jim Santiano Jr." → "Jim S". */
const NAME_SUFFIXES = new Set(['jr', 'sr', 'ii', 'iii', 'iv', 'v'])

function normalizeNameToken(token: string): string {
  return token.replace(/\.$/, '').toLowerCase()
}

/**
 * Mask a full name to first name + last initial, e.g. "Katie Cruz" → "Katie C".
 * Used to protect a person's identity until they're connected with the viewer.
 * A leading honorific is kept ("Dr. Julie Robinson" → "Dr. Julie R") and anything
 * after a comma (credentials) is ignored. The initial comes from the last token
 * that begins with a letter and is not a generational suffix, so "Jim Santiano 02"
 * and "Jim Santiano Jr." → "Jim S". A title followed by a single surname masks that
 * surname ("Dr. Robinson" → "Dr. R"); a single untitled word is returned unchanged.
 * Mirrors maskNameToFirstInitial in the backend's supervision_name_privacy.
 */
export function maskNameToFirstInitial(fullName: string | null | undefined): string {
  const parts = (fullName ?? '').split(',')[0].trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return ''

  const honorifics: string[] = []
  while (parts.length > 0 && HONORIFICS.has(normalizeNameToken(parts[0]))) {
    honorifics.push(parts.shift() as string)
  }
  const prefix = honorifics.length > 0 ? `${honorifics.join(' ')} ` : ''
  if (parts.length === 0) return honorifics.join(' ')

  const first = parts[0]
  for (let i = parts.length - 1; i >= 1; i--) {
    const token = parts[i]
    const initial = token[0]
    if (/\p{L}/u.test(initial) && !NAME_SUFFIXES.has(normalizeNameToken(token))) {
      return `${prefix}${first} ${initial.toUpperCase()}`
    }
  }
  // Only one name token left. After a title it is almost certainly a surname.
  if (honorifics.length > 0 && /\p{L}/u.test(first[0])) {
    return `${prefix}${first[0].toUpperCase()}`
  }
  return `${prefix}${first}`
}

/**
 * Hire statuses for which a supervisor is considered "connected" to a supervisee and may
 * see their full name. Anything else (NOT_HIRED, PENDING, REVIEWED, REJECTED, CANCELED)
 * stays masked. Mirrors ACCEPTED_HIRE_STATUSES in the backend's supervision_name_privacy.
 */
const CONNECTED_HIRE_STATUSES = new Set(['ACCEPTED', 'ACTIVE', 'COMPLETED'])

export function isConnectedHireStatus(hireStatus: string | null | undefined): boolean {
  return CONNECTED_HIRE_STATUSES.has((hireStatus ?? '').toUpperCase())
}

/** Full name when connected, otherwise masked to first name + last initial. */
export function formatSuperviseeDisplayName(
  fullName: string | null | undefined,
  hireStatus: string | null | undefined,
): string {
  return isConnectedHireStatus(hireStatus)
    ? (fullName ?? '').trim()
    : maskNameToFirstInitial(fullName)
}

// ─── Location ─────────────────────────────────────────────────────────────────

export function formatLocation(
  city: string | null | undefined,
  state: string | null | undefined,
  zipcode?: string | null,
): string {
  const parts = [city, state].filter(Boolean).join(', ')
  if (!parts) return 'N/A'
  return zipcode ? `${parts} ${zipcode}` : parts
}

/** City and state for compact UI; null when both missing (unlike {@link formatLocation}). */
export function formatCityStateLine(
  city: string | null | undefined,
  state: string | null | undefined,
): string | null {
  const c = city?.trim()
  const s = state?.trim()
  if (c && s) return `${c}, ${s}`
  return c || s || null
}

// ─── Date ─────────────────────────────────────────────────────────────────────

/** Formats an ISO date string to "April 13, 2026". Returns "N/A" for nullish. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'N/A'
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

/**
 * Formats a calendar date (a start date, an expiration date — anything picked
 * with a date input) to "April 13, 2026". The API returns those as UTC
 * midnight, which {@link formatDate} would show a day early in US timezones,
 * so this formats the date part as-is. Returns "N/A" for nullish.
 */
export function formatDateOnly(iso: string | null | undefined): string {
  if (!iso) return 'N/A'
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

// ─── Fee ──────────────────────────────────────────────────────────────────────

const FEE_TYPE_SUFFIX: Record<string, string> = {
  HOURLY: '/hr',
  MONTHLY: '/month',
}

/** Formats a dollar-denominated fee amount with its type suffix. */
export function formatFeeAmount(
  amount: number | null | undefined,
  feeType: string | null | undefined,
): string {
  if (amount == null) return 'N/A'
  const suffix = feeType ? (FEE_TYPE_SUFFIX[feeType] ?? '') : ''
  return `$${amount}${suffix}`
}

export function formatFeeType(feeType: string | null | undefined): string {
  if (!feeType) return 'N/A'
  return { HOURLY: 'Hourly', MONTHLY: 'Monthly' }[feeType] ?? feeType
}

// ─── Enum label resolution ────────────────────────────────────────────────────

/**
 * Best-effort label for stored API enum codes (`SCREAMING_SNAKE_CASE`).
 * Leaves credentials, acronyms, and normal phrases (e.g. LCMFT, LMFT, mixed case) unchanged.
 */
export function humanizeScreamingSnakeCase(raw: string): string {
  const s = raw.trim()
  if (!s) return s
  if (!s.includes('_')) return s
  return s
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}

/**
 * Resolves an enum value to its human-readable label from a list of options.
 * If there is no match, applies {@link humanizeScreamingSnakeCase} when the value looks
 * like an enum code; otherwise returns the value unchanged.
 */
export function resolveOptionLabel(
  value: string | null | undefined,
  options: SelectOption[],
): string {
  if (!value) return 'N/A'
  return options.find((o) => o.value === value)?.label ?? humanizeScreamingSnakeCase(value)
}

/**
 * Resolves an array of enum values to human-readable labels.
 * Values without a matching option use {@link humanizeScreamingSnakeCase} when they look
 * like enum codes; otherwise the raw value is kept.
 */
export function resolveOptionLabels(values: string[], options: SelectOption[]): string[] {
  return values.map(
    (v) => options.find((o) => o.value === v)?.label ?? humanizeScreamingSnakeCase(v),
  )
}

// ─── Supervision format ───────────────────────────────────────────────────────

const SUPERVISION_FORMAT_LABELS: Record<string, string> = {
  VIRTUAL: 'Virtual',
  IN_PERSON: 'In-Person',
  HYBRID: 'Hybrid',
}

export function formatSupervisionFormat(fmt: string | null | undefined): string {
  if (!fmt) return 'N/A'
  return SUPERVISION_FORMAT_LABELS[fmt] ?? fmt
}

// ─── Availability ─────────────────────────────────────────────────────────────

const AVAILABILITY_LABELS: Record<string, string> = {
  FLEXIBLE: 'Flexible',
  WEEKDAYS: 'Weekdays',
  EVENINGS: 'Evenings',
  WEEKENDS: 'Weekends',
  BY_APPOINTMENT: 'By Appointment',
}

export function formatAvailability(availability: string | null | undefined): string {
  if (!availability) return 'N/A'
  return AVAILABILITY_LABELS[availability] ?? availability
}

// ─── Client / patient population ─────────────────────────────────────────────

/**
 * Mirrors the backend PATIENT_POPULATION_SUGGESTIONS labels so server-rendered
 * pages and search cards can label codes without fetching the options list.
 */
const PATIENT_POPULATION_LABELS: Record<string, string> = {
  INFANTS_EARLY_CHILDHOOD: 'Infants & Early Childhood (0–5)',
  CHILDREN: 'Children',
  ADOLESCENTS: 'Adolescents',
  YOUNG_ADULTS: 'Young Adults / College Students',
  ADULTS: 'Adults',
  OLDER_ADULTS: 'Older Adults (65+)',
  FAMILIES: 'Families',
  COUPLES: 'Couples',
  PARENTS: 'Parents',
  LGBTQIA_PLUS: 'LGBTQIA+',
  TRANSGENDER_NONBINARY: 'Transgender & Nonbinary',
  BIPOC: 'BIPOC / People of Color',
  IMMIGRANTS_REFUGEES: 'Immigrants & Refugees',
  FAITH_BASED: 'Faith-Based / Religious Communities',
  NEURODIVERGENT: 'Neurodivergent',
  AUTISM_SPECTRUM: 'Autism Spectrum',
  PEOPLE_WITH_DISABILITIES: 'People with Disabilities',
  DEAF_HARD_OF_HEARING: 'Deaf & Hard of Hearing',
  SERIOUS_MENTAL_ILLNESS: 'Serious Mental Illness (SMI)',
  CO_OCCURRING_SUBSTANCE_USE: 'Co-occurring / Substance Use',
  VETERANS_MILITARY: 'Veterans & Military Families',
  FIRST_RESPONDERS: 'First Responders',
  HEALTHCARE_WORKERS: 'Healthcare Workers',
  JUSTICE_INVOLVED: 'Justice-Involved / Forensic',
  FOSTER_CARE_ADOPTION: 'Foster Care & Adoption',
  PEOPLE_EXPERIENCING_HOMELESSNESS: 'People Experiencing Homelessness',
}

/** Label for a population code; unknown/legacy codes fall back to Title Case. */
export function formatPatientPopulation(value: string): string {
  return (
    PATIENT_POPULATION_LABELS[value] ??
    value
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
  )
}

// ─── Type of supervisor (GET /supervision/options `supervisorType`; same list as signup) ─

/** Stored values from the previous counseling-focused option list and older API shapes. */
const LEGACY_SUPERVISOR_TYPE_LABELS: Record<string, string> = {
  LPC_SUPERVISOR: 'LPC Supervisor',
  LPCC_SUPERVISOR: 'LPCC Supervisor',
  LMHC_SUPERVISOR: 'LMHC Supervisor',
  LMFT_SUPERVISOR: 'LMFT Supervisor',
  LCSW_SUPERVISOR: 'LCSW Supervisor',
  LICSW_SUPERVISOR: 'LICSW Supervisor',
  CLINICAL_SUPERVISOR: 'Clinical Supervisor',
  ACS: 'Approved Clinical Supervisor (ACS)',
  BOARD_APPROVED_SUPERVISOR: 'Board Approved Supervisor',
  FIELD_SUPERVISOR: 'Field Supervisor',
  Collaborating_Physician: 'Collaborating Physician',
  Preceptor: 'Preceptor',
  Supervising_Physician: 'Supervising Physician',
  Supervisor: 'Supervisor',
}

/** When options are still loading or the API adds a code not yet in the list — no parallel enum map. */
function humanizeSupervisorTypeFallback(raw: string): string {
  return raw
    .split(/[_ ]/)
    .filter(Boolean)
    .map((part) => {
      // Keep short ALL-CAPS acronyms (e.g. LPC, ACS) unchanged
      if (part.length >= 2 && part.length <= 6 && part === part.toUpperCase()) {
        return part
      }
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
    })
    .join(' ')
}

/** Normalizes API values that may be a single string or `String[]` (Prisma JSON / multipart). */
export function coerceStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean)
  }
  if (typeof value === 'string' && value.trim()) {
    return [value.trim()]
  }
  return []
}

function resolveOneSupervisorTypeLabel(key: string, options: SelectOption[]): string {
  const label =
    options.find((o) => o.value === key)?.label ??
    LEGACY_SUPERVISOR_TYPE_LABELS[key] ??
    humanizeSupervisorTypeFallback(key)
  // Shared display override so "Mental Health Counselors" reads
  // "Mental Health Counselor Supervisor" everywhere this family renders.
  return supervisionTypeDisplayLabel(label)
}

/**
 * Resolves the display label from `useSuperviseeFormOptions().supervisorTypes` (or any matching
 * `SelectOption[]`). If there is no match, returns a best-effort humanized string (not the raw
 * code) so the UI stays readable while options load or for unknown values.
 * Accepts a single code or multiple (comma-separated in the UI).
 */
export function resolveSupervisorTypeLabel(
  value: string | string[] | null | undefined,
  options: SelectOption[],
): string {
  const keys = coerceStringList(value)
  if (keys.length === 0) return 'N/A'
  return keys.map((key) => resolveOneSupervisorTypeLabel(key, options)).join(', ')
}

const DEFAULT_SUPERVISOR_ROLE_LABEL = 'Supervisor'

/**
 * Badge / subtitle label for a supervisor's role: uses `supervisorType` when set,
 * otherwise falls back to "Supervisor" (or a custom fallback).
 */
export function formatSupervisorTypeLabel(
  supervisorType: string | null | undefined,
  options: SelectOption[] = [],
  fallback: string = DEFAULT_SUPERVISOR_ROLE_LABEL,
): string {
  const raw = typeof supervisorType === 'string' ? supervisorType.trim() : ''
  if (!raw) return fallback
  return resolveOneSupervisorTypeLabel(raw, options)
}

/**
 * Unique display labels for every role a supervisor serves: the primary
 * `supervisorType` plus any Medical Director secondary offerings
 * (Supervising/Collaborating Physician). Empty `fallback` yields an empty
 * list when there is no type at all.
 */
export function getSupervisorTypeDisplayLabels(
  supervisorType: string | null | undefined,
  offerings: { supervisorType?: string | null }[] | null | undefined,
  options: SelectOption[] = [],
  fallback: string = DEFAULT_SUPERVISOR_ROLE_LABEL,
): string[] {
  const labels: string[] = []
  const primary = typeof supervisorType === 'string' ? supervisorType.trim() : ''
  if (primary) labels.push(resolveOneSupervisorTypeLabel(primary, options))
  for (const offering of offerings ?? []) {
    const name = offering.supervisorType?.trim()
    if (name) labels.push(resolveOneSupervisorTypeLabel(name, options))
  }
  const unique = [...new Set(labels)]
  if (unique.length > 0) return unique
  return fallback ? [fallback] : []
}

/** `getSupervisorTypeDisplayLabels` joined for one-line sublines, e.g. "Medical Director · Supervising Physician". */
export function formatSupervisorTypeWithOfferings(
  supervisorType: string | null | undefined,
  offerings: { supervisorType?: string | null }[] | null | undefined,
  options: SelectOption[] = [],
  fallback: string = DEFAULT_SUPERVISOR_ROLE_LABEL,
): string {
  return getSupervisorTypeDisplayLabels(supervisorType, offerings, options, fallback).join(' · ')
}

/** Supervisor type for mental health counselor supervisees (MHC). */
export const MHC_SUPERVISOR_TYPE = SUPERVISOR_TYPE_QUERY_MAP['mental-health-counselor']!

/** MHC supervisees track required supervision hours; PA/NP hire flows do not. */
export function requiresSupervisionHours(
  typeOfSupervisorNeeded: string | null | undefined,
): boolean {
  return (typeOfSupervisorNeeded?.trim() ?? '') === MHC_SUPERVISOR_TYPE
}

/**
 * The profile's "Supervision Hours Needed" applies to every supervision type
 * except Medical Director (a monthly service, not a count of hours) and
 * Preceptor (students record the program's clinical hours in
 * clinicalHoursRequired instead). Separate from requiresSupervisionHours,
 * which gates the per-hire hours (MHC only).
 */
export function requiresSupervisionHoursNeeded(
  typeOfSupervisorNeeded: string | null | undefined,
): boolean {
  const name = typeOfSupervisorNeeded?.trim() ?? ''
  return name !== '' && !isMedicalDirectorType({ name }) && !isPreceptorType({ name })
}

/** Positive whole numbers only — rejects 0, 01, 001, etc. */
export const SUPERVISION_HOURS_INPUT_PATTERN = /^[1-9]\d*$/

export function isValidSupervisionHoursInput(value: string): boolean {
  return SUPERVISION_HOURS_INPUT_PATTERN.test(value.trim())
}

export function parseSupervisionHoursInput(
  value: string | number | null | undefined,
): number | null {
  if (value == null) return null
  const raw = String(value).trim()
  if (!isValidSupervisionHoursInput(raw)) return null
  return parseInt(raw, 10)
}

export function formatSupervisionHours(value: number | null | undefined): string {
  if (value == null) return ''
  return `${value.toLocaleString('en-US')} hour${value === 1 ? '' : 's'}`
}

/**
 * Ranges a supervisee picks for "Supervision Hours Needed" on their profile.
 * Values match the backend's SUPERVISION_HOURS_NEEDED_VALUES.
 */
export const SUPERVISION_HOURS_NEEDED_OPTIONS = [
  { label: '1,000 or less', value: 'UP_TO_1000' },
  { label: '1,000 - 2,000', value: '1000_2000' },
  { label: '2,000 - 3,000', value: '2000_3000' },
  { label: '3,000+', value: '3000_PLUS' },
] as const

export const SUPERVISION_HOURS_NEEDED_REQUIRED_MESSAGE =
  'Please select the supervision hours you need'

/** Display label for a stored range code; '' when unset or unknown. */
export function formatSupervisionHoursNeeded(value: string | null | undefined): string {
  return SUPERVISION_HOURS_NEEDED_OPTIONS.find((option) => option.value === value)?.label ?? ''
}

// ─── Hours available weekly (supervisor) ─────────────────────────────────────

/**
 * Ranges a supervisor picks for "Hours Available Weekly" on their profile.
 * Values match the backend's WEEKLY_HOURS_AVAILABLE_VALUES.
 */
export const WEEKLY_HOURS_AVAILABLE_OPTIONS = [
  { label: '5-10 hours', value: '5_10' },
  { label: '11-20 hours', value: '11_20' },
  { label: '21-30 hours', value: '21_30' },
  { label: '31-40+ hours', value: '31_PLUS' },
] as const

export const WEEKLY_HOURS_AVAILABLE_REQUIRED_MESSAGE = 'Please select your hours available weekly'

/** Every supervisor type except Medical Director (a monthly service, not hours). */
export function requiresWeeklyHoursAvailable(supervisorType: string | null | undefined): boolean {
  const name = supervisorType?.trim() ?? ''
  return name !== '' && !isMedicalDirectorType({ name })
}

/** Display label for a stored range code; '' when unset or unknown. */
export function formatWeeklyHoursAvailable(value: string | null | undefined): string {
  return WEEKLY_HOURS_AVAILABLE_OPTIONS.find((option) => option.value === value)?.label ?? ''
}

// ─── Budget range ─────────────────────────────────────────────────────────────

const BUDGET_TYPE_SUFFIX: Record<string, string> = {
  HOURLY: '/hr',
  MONTHLY: '/month',
}

export function formatBudgetRange(
  start: number | null | undefined,
  end: number | null | undefined,
  type: string | null | undefined,
): string {
  if (start == null && end == null) return 'N/A'
  const suffix = type ? (BUDGET_TYPE_SUFFIX[type] ?? '') : ''
  // Monthly budgets are a single amount (stored in `end`; `start` is 0)
  if (type === 'MONTHLY' && end != null) return `$${end}${suffix}`
  if (start != null && end != null) return `$${start}–$${end}${suffix}`
  if (start != null) return `From $${start}${suffix}`
  return `Up to $${end}${suffix}`
}

// ─── How soon looking ─────────────────────────────────────────────────────────

// Labels must match the backend options (`/supervision/options?param=howSoon`)
// shown in the signup and profile-edit dropdowns.
const HOW_SOON_LABELS: Record<string, string> = {
  IMMEDIATELY: 'Immediately',
  WITHIN_2_WEEKS: 'Within 2 weeks',
  WITHIN_1_MONTH: 'Within 1 month',
  WITHIN_2_MONTHS: 'Within 2 months',
  WITHIN_6_MONTHS: 'Within 6 months',
  CUSTOM_DATE: 'Custom date',
}

const HOW_SOON_LABELS_COMPACT: Record<string, string> = {
  IMMEDIATELY: 'ASAP',
  WITHIN_2_WEEKS: 'Within 2 weeks',
  WITHIN_1_MONTH: 'Within 1 month',
  WITHIN_2_MONTHS: 'Within 2 months',
  WITHIN_6_MONTHS: 'Within 6 months',
  CUSTOM_DATE: 'Custom date',
}

/** Formats supervisee howSoonLooking (+ optional custom date). */
export function formatHowSoonLooking(
  value: string | null | undefined,
  lookingDate?: string | null | undefined,
  options?: { compact?: boolean; emptyFallback?: string },
): string {
  const emptyFallback = options?.emptyFallback ?? 'N/A'
  if (!value) return emptyFallback

  if (value === 'CUSTOM_DATE') {
    if (!lookingDate) return options?.compact ? 'Custom date' : 'Custom date'
    return new Date(lookingDate).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const labels = options?.compact ? HOW_SOON_LABELS_COMPACT : HOW_SOON_LABELS
  return labels[value] ?? value
}

// ─── Phone ────────────────────────────────────────────────────────────────────

/** Formats a raw phone string as (XXX) XXX-XXXX. Returns "N/A" for nullish. */
export function formatContactNumber(value: string | null | undefined): string {
  if (!value?.trim()) return 'N/A'
  const formatted = formatUSPhoneForDisplay(value)
  return formatted || value
}

// ─── Initials ─────────────────────────────────────────────────────────────────

export function getInitials(name: string | null | undefined): string {
  if (!name?.trim()) return '?'
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? '')
    .join('')
}
