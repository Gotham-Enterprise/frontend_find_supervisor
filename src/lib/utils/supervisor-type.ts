/** Keep in sync with backend `utils/supervisor-type.js` and admin `supervisorSignupOptions.ts`. */
import type { RefinementCtx } from 'zod'

import { getLicenseTypeMeaning } from '@/lib/constants/license-type-meanings'

export const PHYSICIAN_SUPERVISOR_TYPES = [
  'Collaborating Physician',
  'Supervising Physician',
  'Medical Director',
] as const

export function isPhysicianSupervisorType(supervisorType: string): boolean {
  return (PHYSICIAN_SUPERVISOR_TYPES as readonly string[]).includes(supervisorType)
}

/**
 * Preceptors host students for program-required clinical hours. They use the
 * license-type path (never degree types) and certifications are optional.
 */
export const PRECEPTOR_SUPERVISOR_TYPE = 'Preceptor'

export function isPreceptorSupervisorType(supervisorType: string): boolean {
  return supervisorType.trim() === PRECEPTOR_SUPERVISOR_TYPE
}

/** Types whose signup/edit forms do not require a certification. */
export function requiresSupervisorCertifications(supervisorType: string): boolean {
  return !isPhysicianSupervisorType(supervisorType) && !isPreceptorSupervisorType(supervisorType)
}

/** Supervisor types restricted to the MONTHLY supervision fee type. */
export const MONTHLY_ONLY_SUPERVISOR_TYPES = ['Medical Director'] as const

export function isMonthlyOnlySupervisorType(supervisorType: string): boolean {
  return (MONTHLY_ONLY_SUPERVISOR_TYPES as readonly string[]).includes(supervisorType)
}

export const MONTHLY_ONLY_FEE_TYPE_MESSAGE =
  'Only the Monthly fee type is available for this supervisor type.'

/** Supervisor types restricted to the HOURLY supervision fee type (Preceptors, for now). */
export const HOURLY_ONLY_SUPERVISOR_TYPES = [PRECEPTOR_SUPERVISOR_TYPE] as const

export function isHourlyOnlySupervisorType(supervisorType: string): boolean {
  return (HOURLY_ONLY_SUPERVISOR_TYPES as readonly string[]).includes(supervisorType.trim())
}

export const HOURLY_ONLY_FEE_TYPE_MESSAGE =
  'Only the Hourly fee type is available for this supervisor type.'

/**
 * Fee types a supervisor can pick. Medical Directors are monthly-only; everyone
 * else is hourly-only, since in-app billing covers hourly supervision. A profile
 * already saved as monthly (from before) keeps that option until they switch.
 */
export function allowedSupervisionFeeTypes(
  supervisorType: string,
  savedFeeType?: string | null,
): ('HOURLY' | 'MONTHLY')[] {
  if (isMonthlyOnlySupervisorType(supervisorType)) return ['MONTHLY']
  if (isHourlyOnlySupervisorType(supervisorType)) return ['HOURLY']
  return savedFeeType?.toUpperCase() === 'MONTHLY' ? ['HOURLY', 'MONTHLY'] : ['HOURLY']
}

/** A non-Medical Director profile still on the retired monthly fee type. */
export function hasLegacyMonthlyFee(supervisorType: string, feeType?: string | null): boolean {
  return !isMonthlyOnlySupervisorType(supervisorType) && feeType?.toUpperCase() === 'MONTHLY'
}

export const PHYSICIAN_CERTIFICATIONS_DISABLED_MESSAGE =
  'Certifications are not required for Collaborating Physicians, Supervising Physicians, or Medical Directors.'

export function getSupervisorCredentialTypeLabel(supervisorType: string): string {
  return isPhysicianSupervisorType(supervisorType) ? 'Degree Type' : 'License Type'
}

export const PHYSICIAN_DEGREE_TYPE_OPTIONS = ['MD', 'DO'] as const

export const physicianDegreeTypeSelectOptions = PHYSICIAN_DEGREE_TYPE_OPTIONS.map((value) => ({
  label: value,
  value,
}))

export function isValidPhysicianDegreeType(value: string): boolean {
  return (PHYSICIAN_DEGREE_TYPE_OPTIONS as readonly string[]).includes(value.trim())
}

type CredentialNameItem = { name: string }

type SupervisorTypeHierarchyOccupation = {
  licenseTypes?: CredentialNameItem[]
  degreeTypes?: CredentialNameItem[]
}

type SupervisorTypeHierarchy = {
  name: string
  occupations: SupervisorTypeHierarchyOccupation[]
}

export function getSupervisorCredentialSelectOptions(
  selectedType: SupervisorTypeHierarchy | undefined,
  selectedOccupation: SupervisorTypeHierarchyOccupation | undefined,
): { label: string; value: string; description?: string }[] {
  if (!selectedType) return []

  if (isPhysicianSupervisorType(selectedType.name)) {
    const source = selectedOccupation?.degreeTypes?.length
      ? selectedOccupation.degreeTypes
      : selectedType.occupations.find((occupation) => occupation.degreeTypes?.length)?.degreeTypes

    if (source?.length) {
      return source.map((item) => ({
        label: item.name,
        value: item.name,
        description: getLicenseTypeMeaning(item.name),
      }))
    }

    return physicianDegreeTypeSelectOptions.map((option) => ({
      ...option,
      description: getLicenseTypeMeaning(option.value),
    }))
  }

  if (!selectedOccupation) return []

  return (selectedOccupation.licenseTypes ?? []).map((item) => ({
    label: item.name,
    value: item.name,
    description: getLicenseTypeMeaning(item.name),
  }))
}

export function getSupervisorDisplayCredential(profile: {
  supervisorType?: string | null
  licenseType?: string | null
  degreeType?: string | null
}): string {
  const supervisorType = profile.supervisorType?.trim() ?? ''
  const licenseType = profile.licenseType?.trim() ?? ''
  const degreeType = profile.degreeType?.trim() ?? ''

  if (isPhysicianSupervisorType(supervisorType) || !licenseType) {
    return degreeType || licenseType
  }

  return licenseType
}

function applySupervisorPhysicianRules(
  data: {
    supervisorType: string
    degreeType: string
    certifications: string[]
    licenses: { licenseType: string }[]
  },
  ctx: RefinementCtx,
) {
  const physician = isPhysicianSupervisorType(data.supervisorType)

  if (physician) {
    if (!data.degreeType?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['degreeType'],
        message: 'Degree type is required',
      })
    } else if (!isValidPhysicianDegreeType(data.degreeType)) {
      ctx.addIssue({
        code: 'custom',
        path: ['degreeType'],
        message: 'Degree type must be MD or DO',
      })
    }
  } else {
    data.licenses.forEach((license, index) => {
      if (!license.licenseType?.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['licenses', index, 'licenseType'],
          message: 'License type is required',
        })
      }
    })
  }

  if (requiresSupervisorCertifications(data.supervisorType) && data.certifications.length === 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['certifications'],
      message: 'Add at least one certification',
    })
  }
}

function applySupervisorMonthlyOnlyFeeRule(
  data: {
    supervisorType?: string
    supervisionFeeType?: string
  },
  ctx: RefinementCtx,
) {
  if (
    data.supervisorType &&
    isMonthlyOnlySupervisorType(data.supervisorType) &&
    data.supervisionFeeType &&
    data.supervisionFeeType !== 'MONTHLY'
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['supervisionFeeType'],
      message: MONTHLY_ONLY_FEE_TYPE_MESSAGE,
    })
  }
  if (
    data.supervisorType &&
    isHourlyOnlySupervisorType(data.supervisorType) &&
    data.supervisionFeeType &&
    data.supervisionFeeType !== 'HOURLY'
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['supervisionFeeType'],
      message: HOURLY_ONLY_FEE_TYPE_MESSAGE,
    })
  }
}

export { applySupervisorMonthlyOnlyFeeRule, applySupervisorPhysicianRules }
