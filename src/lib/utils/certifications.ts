import type { SelectOption } from '@/lib/api/options'

/** Explicit "no certifications" answer in the backend's certificate options. */
export const NO_CERTIFICATIONS_VALUE = 'NONE'

/**
 * Keeps "None" exclusive: picking it clears the other certifications, and
 * picking a certification clears "None".
 */
export function resolveCertificationSelection(previous: string[], next: string[]): string[] {
  if (!next.includes(NO_CERTIFICATIONS_VALUE)) return next
  if (!previous.includes(NO_CERTIFICATIONS_VALUE)) return [NO_CERTIFICATIONS_VALUE]
  const others = next.filter((value) => value !== NO_CERTIFICATIONS_VALUE)
  return others.length > 0 ? others : next
}

/** Certifications to show on a profile — "None" is an answer, not a credential. */
export function getDisplayCertifications(values: string[] | null | undefined): string[] {
  return (values ?? []).filter((value) => value !== NO_CERTIFICATIONS_VALUE)
}

/** Alphabetical, with "None" first so it is easy to find. */
export function sortCertificationOptions(options: SelectOption[]): SelectOption[] {
  const rank = (option: SelectOption) => (option.value === NO_CERTIFICATIONS_VALUE ? 0 : 1)
  return [...options].sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label))
}
