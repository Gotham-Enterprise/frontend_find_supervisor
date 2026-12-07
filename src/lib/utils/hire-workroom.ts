import { MEDICAL_DIRECTOR_TYPE_NAME, PRECEPTOR_TYPE_NAME } from '@/lib/utils/supervisee-eligibility'

export type WorkroomTab = 'overview' | 'timesheet' | 'billing' | 'activity' | 'messages' | 'details'

/**
 * The supervisee's hired list a hire lives on (Medical Director and Preceptor
 * hires each have their own page).
 */
export type HiredListPath = '/hired-supervisors' | '/hired-medical-directors' | '/hired-preceptors'

export function hiredListPath(hire: {
  typeOfSupervisorNeeded: string | string[] | null
}): HiredListPath {
  const raw = hire.typeOfSupervisorNeeded
  const needed = Array.isArray(raw) ? raw : raw ? [raw] : []
  if (needed.some((name) => name?.trim() === MEDICAL_DIRECTOR_TYPE_NAME)) {
    return '/hired-medical-directors'
  }
  if (needed.some((name) => name?.trim() === PRECEPTOR_TYPE_NAME)) return '/hired-preceptors'
  return '/hired-supervisors'
}

/** A supervisee's workroom for one hire, under the hired list it lives on. */
export function workroomHref(
  hireId: string,
  tab?: WorkroomTab,
  listPath: HiredListPath = '/hired-supervisors',
): string {
  const base = `${listPath}/${hireId}`
  return tab && tab !== 'overview' ? `${base}?tab=${tab}` : base
}
