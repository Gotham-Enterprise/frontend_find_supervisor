import { z } from 'zod'

import type { UpdateSuperviseeProfilePayload } from '@/lib/api/supervisee-profile'
import {
  applyIdentityPreferenceRules,
  getIdentityPreferenceFormValues,
  identityPreferenceFieldsSchema,
  identityPreferencesToPayload,
} from '@/lib/forms/identity-preferences'
import { normalizeNumberFieldInput } from '@/lib/utils/number-input'
import { formatUSPhoneForDisplay, normalizeUSPhoneNumber } from '@/lib/utils/phone'
import {
  coerceStringList,
  requiresSupervisionHoursNeeded,
  SUPERVISION_HOURS_NEEDED_REQUIRED_MESSAGE,
} from '@/lib/utils/profile-formatters'
import {
  isMedicalDirectorType,
  isPreceptorType,
  MEDICAL_DIRECTOR_TYPE_NAME,
  SUPERVISION_TYPE_REQUIRED_MESSAGE,
} from '@/lib/utils/supervisee-eligibility'
import type { SuperviseeProfileData } from '@/types/supervisee-profile'

export const SUPERVISEE_PROFILE_FORMAT_OPTIONS = [
  { label: 'Virtual', value: 'VIRTUAL' },
  { label: 'In-Person', value: 'IN_PERSON' },
  { label: 'Hybrid', value: 'HYBRID' },
] as const

export const SUPERVISEE_PROFILE_BUDGET_TYPE_OPTIONS = [
  { label: 'Hourly', value: 'HOURLY' },
  { label: 'Monthly', value: 'MONTHLY' },
] as const

export const SUPERVISEE_CREDENTIAL_TITLE_LABEL = 'Credential or License Type'
export const SUPERVISEE_CREDENTIAL_TITLE_PLACEHOLDER = 'e.g. AMFT, LPC-Associate, ACSW, PA'

/** A preceptee (student) profile: the need is a Preceptor. */
export function isPrecepteeProfileNeed(typeOfSupervisorNeeded: string | null | undefined): boolean {
  const name = typeOfSupervisorNeeded?.trim() ?? ''
  return name !== '' && isPreceptorType({ name })
}

export const editSuperviseeProfileSchema = z
  .object({
    fullName: z.string().min(1, 'Full name is required').max(100),
    // Optional pronouns / gender identity / languages + visibility flags (account-level)
    ...identityPreferenceFieldsSchema,
    contactNumber: z.string().min(1, 'Contact number is required'),
    city: z.string().min(1, 'City is required'),
    state: z.string().min(1, 'State is required'),
    zipcode: z
      .string()
      .min(5, 'Zipcode must be at least 5 digits')
      .max(10)
      .regex(/^\d{5}(-\d{4})?$/, 'Enter a valid US zipcode'),
    occupationId: z.string().min(1, 'Occupation is required'),
    specialtyId: z.string().optional(),
    // Credential + its state — required for licensed supervisees; students
    // (Preceptor need) hold no credential and give their program details instead
    // (enforced in the superRefine below, matching signup).
    title: z.string().max(100),
    // State tied to the credential (US state abbreviation, e.g. "TX") — matches signup
    licensureState: z.string(),
    schoolName: z.string().max(200, 'Must be 200 characters or less').default(''),
    degreeProgram: z.string().max(200, 'Must be 200 characters or less').default(''),
    expectedGraduation: z.string().default(''),
    clinicalHoursRequired: z.preprocess(
      normalizeNumberFieldInput,
      z
        .number('Please enter the clinical hours your program requires')
        .int('Clinical hours must be a whole number')
        .min(1, 'Clinical hours must be at least 1')
        .max(10000, 'Clinical hours must be 10,000 or less')
        .optional(),
    ),
    rotationStartDate: z.string().optional(),
    rotationEndDate: z.string().optional(),
    stateOfLicensure: z.array(z.string()).min(1, 'At least one state of licensure is required'),
    // Required unless `needsMedicalDirector` is checked — enforced in the superRefine below.
    typeOfSupervisorNeeded: z.string(),
    // Medical Director is requested via a checkbox rather than the dropdown, since it can
    // be combined with any supervision type or requested on its own (matches signup).
    needsMedicalDirector: z.boolean().default(false),
    // Required only when a supervision type is selected (it cascades from the type).
    superviseeOccupation: z.string(),
    superviseeSpecialty: z.string().optional(),
    // Supervision-only preferences — required only when a supervision type is
    // selected (hidden for an MD-only profile); enforced in the superRefine below.
    howSoonLooking: z.string(),
    lookingDate: z.string().optional(),
    preferredFormat: z.string().min(1, 'Preferred format is required'),
    availability: z.string().min(1, 'Availability is required'),
    idealSupervisor: z.string().min(1, 'Description of ideal supervisor is required').max(500),
    budgetRangeType: z.string(),
    budgetRangeStart: z.preprocess(normalizeNumberFieldInput, z.number().min(0).optional()),
    budgetRangeEnd: z.preprocess(normalizeNumberFieldInput, z.number().min(0).optional()),
    // Required for every need except Medical Director — enforced in the superRefine below.
    supervisionHoursNeeded: z.string().optional(),
    // Medical Director need preferences (md* columns) — required only when the
    // checkbox is ticked; enforced in the superRefine below.
    mdPreferredOccupation: z.string(),
    mdPreferredSpecialty: z.string().optional(),
    mdHowSoonLooking: z.string(),
    mdLookingDate: z.string().optional(),
    mdMonthlyBudget: z.preprocess(
      normalizeNumberFieldInput,
      z.number().min(1, 'Monthly budget must be at least $1').optional(),
    ),
    mdIdealDescription: z.string().max(500, 'Must be 500 characters or less').optional(),
    // Required self introduction (separate from idealSupervisor). Existing
    // profiles saved without one must add it on their next edit.
    introduction: z
      .string()
      .trim()
      .min(1, 'Please introduce yourself')
      .max(500, 'Must be 500 characters or less'),
    uploadProfilePhoto: z.any().optional(),
  })
  .superRefine((data, ctx) => {
    applyIdentityPreferenceRules(data, ctx)
    if (isPrecepteeProfileNeed(data.typeOfSupervisorNeeded)) {
      if (!data.schoolName.trim()) {
        ctx.addIssue({ code: 'custom', path: ['schoolName'], message: 'School name is required' })
      }
      if (!data.degreeProgram.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['degreeProgram'],
          message: 'Degree program is required',
        })
      }
      if (!data.expectedGraduation.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['expectedGraduation'],
          message: 'Expected graduation is required',
        })
      }
      if (data.clinicalHoursRequired == null) {
        ctx.addIssue({
          code: 'custom',
          path: ['clinicalHoursRequired'],
          message: 'Please enter the clinical hours your program requires',
        })
      }
      if (
        data.rotationStartDate &&
        data.rotationEndDate &&
        Date.parse(data.rotationEndDate) < Date.parse(data.rotationStartDate)
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['rotationEndDate'],
          message: 'Rotation end date must be on or after the start date',
        })
      }
    } else {
      if (!data.title.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['title'],
          message: 'Credential or license type is required',
        })
      }
      if (!data.licensureState.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['licensureState'],
          message: 'State of licensure is required',
        })
      }
    }
    if (data.howSoonLooking === 'CUSTOM_DATE' && !data.lookingDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['lookingDate'],
        message: 'Please select a date',
      })
    }
    if (!data.typeOfSupervisorNeeded && !data.needsMedicalDirector) {
      ctx.addIssue({
        code: 'custom',
        path: ['typeOfSupervisorNeeded'],
        message: SUPERVISION_TYPE_REQUIRED_MESSAGE,
      })
    }
    // Existing profiles saved without hours must pick a range on their next edit.
    if (
      requiresSupervisionHoursNeeded(data.typeOfSupervisorNeeded) &&
      !data.supervisionHoursNeeded
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['supervisionHoursNeeded'],
        message: SUPERVISION_HOURS_NEEDED_REQUIRED_MESSAGE,
      })
    }
    if (data.typeOfSupervisorNeeded && !data.superviseeOccupation) {
      ctx.addIssue({
        code: 'custom',
        path: ['superviseeOccupation'],
        message: 'Occupation is required',
      })
    }
    if (data.typeOfSupervisorNeeded) {
      if (!data.howSoonLooking) {
        ctx.addIssue({
          code: 'custom',
          path: ['howSoonLooking'],
          message: 'Please select how soon you need a supervisor',
        })
      }
      if (!data.budgetRangeType) {
        ctx.addIssue({
          code: 'custom',
          path: ['budgetRangeType'],
          message: 'Budget type is required',
        })
      } else if (
        isPrecepteeProfileNeed(data.typeOfSupervisorNeeded) &&
        data.budgetRangeType !== 'HOURLY'
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['budgetRangeType'],
          message: 'Only the Hourly budget type is available for preceptorships',
        })
      }
    }
    if (data.needsMedicalDirector) {
      if (!data.mdHowSoonLooking) {
        ctx.addIssue({
          code: 'custom',
          path: ['mdHowSoonLooking'],
          message: 'Please select how soon you need a medical director',
        })
      }
      if (data.mdHowSoonLooking === 'CUSTOM_DATE' && !data.mdLookingDate) {
        ctx.addIssue({ code: 'custom', path: ['mdLookingDate'], message: 'Please select a date' })
      }
      if (data.mdMonthlyBudget == null) {
        ctx.addIssue({
          code: 'custom',
          path: ['mdMonthlyBudget'],
          message: 'Please enter your monthly budget for a medical director',
        })
      }
      // Own MD description only in the combined case — an MD-only profile's
      // single About description serves the MD need (mirrors signup).
      if (data.typeOfSupervisorNeeded) {
        const mdDescription = (data.mdIdealDescription ?? '').trim()
        if (!mdDescription) {
          ctx.addIssue({
            code: 'custom',
            path: ['mdIdealDescription'],
            message: 'Please describe your ideal medical director',
          })
        } else if (mdDescription.length < 20) {
          ctx.addIssue({
            code: 'custom',
            path: ['mdIdealDescription'],
            message: 'Description must be at least 20 characters',
          })
        }
      }
    }
  })

export type EditSuperviseeProfileFormValues = z.infer<typeof editSuperviseeProfileSchema>

export function getDefaultSuperviseeProfileFormValues(
  profile: SuperviseeProfileData,
): EditSuperviseeProfileFormValues {
  const defaultOccupationId = String(
    profile.occupationId ?? profile.occupation?.id ?? profile.user.occupation?.id ?? '',
  )
  const defaultSpecialtyId = String(
    profile.specialtyId ?? profile.specialty?.id ?? profile.user.specialty?.id ?? '',
  )

  // The stored array holds at most one supervision type plus, optionally, Medical
  // Director — split back into the dropdown value and the checkbox.
  const storedSupervisionTypes = coerceStringList(profile.typeOfSupervisorNeeded)

  return {
    fullName: profile.user.fullName ?? '',
    ...getIdentityPreferenceFormValues(profile.user),
    contactNumber: formatUSPhoneForDisplay(profile.user.contactNumber ?? ''),
    city: profile.user.city ?? '',
    state: profile.user.state ?? '',
    zipcode: profile.user.zipcode ?? '',
    occupationId: defaultOccupationId,
    specialtyId: defaultSpecialtyId,
    title: profile.title ?? '',
    licensureState: profile.licensureState ?? '',
    schoolName: profile.schoolName ?? '',
    degreeProgram: profile.degreeProgram ?? '',
    expectedGraduation: profile.expectedGraduation ? profile.expectedGraduation.slice(0, 10) : '',
    clinicalHoursRequired: profile.clinicalHoursRequired ?? undefined,
    rotationStartDate: profile.rotationStartDate ? profile.rotationStartDate.slice(0, 10) : '',
    rotationEndDate: profile.rotationEndDate ? profile.rotationEndDate.slice(0, 10) : '',
    stateOfLicensure: profile.user.stateOfLicensure ?? [],
    typeOfSupervisorNeeded:
      storedSupervisionTypes.find((name) => !isMedicalDirectorType({ name })) ?? '',
    needsMedicalDirector: storedSupervisionTypes.some((name) => isMedicalDirectorType({ name })),
    superviseeOccupation: profile.superviseeOccupation ?? '',
    superviseeSpecialty: profile.superviseeSpecialty ?? '',
    howSoonLooking: profile.howSoonLooking ?? '',
    lookingDate: profile.lookingDate ? profile.lookingDate.slice(0, 10) : '',
    preferredFormat: profile.preferredFormat ?? '',
    availability: profile.availability ?? '',
    idealSupervisor: profile.idealSupervisor ?? '',
    budgetRangeType: profile.budgetRangeType ?? '',
    budgetRangeStart: profile.budgetRangeStart ?? undefined,
    budgetRangeEnd: profile.budgetRangeEnd ?? undefined,
    supervisionHoursNeeded: profile.supervisionHoursNeeded ?? '',
    mdPreferredOccupation: profile.mdPreferredOccupation ?? '',
    mdPreferredSpecialty: profile.mdPreferredSpecialty ?? '',
    mdHowSoonLooking: profile.mdHowSoonLooking ?? '',
    mdLookingDate: profile.mdLookingDate ? profile.mdLookingDate.slice(0, 10) : '',
    // 0 is the column default, not a real budget
    mdMonthlyBudget: profile.mdMonthlyBudget || undefined,
    mdIdealDescription: profile.mdIdealDescription ?? '',
    introduction: profile.introduction ?? '',
    uploadProfilePhoto: undefined,
  }
}

export function superviseeProfileFormValuesToPayload(
  values: EditSuperviseeProfileFormValues,
): UpdateSuperviseeProfilePayload {
  // The selected supervision type plus Medical Director when its checkbox is ticked
  // (the checkbox can also stand alone) — mirrors buildSuperviseeFormData in signup.
  const supervisionTypes = [
    ...new Set(
      [
        values.typeOfSupervisorNeeded,
        values.needsMedicalDirector ? MEDICAL_DIRECTOR_TYPE_NAME : '',
      ].filter(Boolean),
    ),
  ]

  const isPreceptee = isPrecepteeProfileNeed(values.typeOfSupervisorNeeded)

  return {
    fullName: values.fullName,
    identity: identityPreferencesToPayload(values),
    contactNumber: values.contactNumber
      ? (normalizeUSPhoneNumber(values.contactNumber) ?? values.contactNumber)
      : undefined,
    city: values.city,
    state: values.state,
    zipcode: values.zipcode || undefined,
    occupation: values.occupationId || undefined,
    specialty: values.specialtyId || undefined,
    title: isPreceptee ? undefined : values.title.trim() || undefined,
    licensureState: isPreceptee ? undefined : values.licensureState || undefined,
    // Preceptee program details — sent only with a Preceptor need (the backend
    // rejects them otherwise and clears them itself when the need changes);
    // '' clears an optional rotation date.
    ...(isPreceptee
      ? {
          schoolName: values.schoolName.trim(),
          degreeProgram: values.degreeProgram.trim(),
          expectedGraduation: values.expectedGraduation,
          clinicalHoursRequired: values.clinicalHoursRequired ?? '',
          rotationStartDate: values.rotationStartDate ?? '',
          rotationEndDate: values.rotationEndDate ?? '',
        }
      : {}),
    stateOfLicensure: values.stateOfLicensure,
    typeOfSupervisorNeeded: supervisionTypes.length > 0 ? supervisionTypes : undefined,
    // '' (not undefined) when cleared, so the backend nulls the stored value — e.g. a
    // Medical Director-only request must not keep the previous type's occupation/specialty
    superviseeOccupation: values.superviseeOccupation,
    superviseeSpecialty: values.superviseeSpecialty ?? '',
    // Supervision-side preferences are sent only while a supervision type is
    // selected — for an MD-only profile the hidden fields stay untouched.
    howSoonLooking: values.typeOfSupervisorNeeded ? values.howSoonLooking || undefined : undefined,
    lookingDate:
      values.typeOfSupervisorNeeded && values.howSoonLooking === 'CUSTOM_DATE'
        ? values.lookingDate || undefined
        : undefined,
    preferredFormat: values.preferredFormat || undefined,
    availability: values.availability || undefined,
    idealSupervisor: values.idealSupervisor || undefined,
    budgetRangeType: values.typeOfSupervisorNeeded
      ? values.budgetRangeType || undefined
      : undefined,
    // Monthly budgets are a single amount stored in `budgetRangeEnd`; `start` is 0
    budgetRangeStart: values.typeOfSupervisorNeeded
      ? values.budgetRangeType === 'MONTHLY'
        ? 0
        : values.budgetRangeStart
      : undefined,
    budgetRangeEnd: values.typeOfSupervisorNeeded ? values.budgetRangeEnd : undefined,
    // '' clears a removed value; the backend also clears it when the need is no longer MHC.
    supervisionHoursNeeded: requiresSupervisionHoursNeeded(values.typeOfSupervisorNeeded)
      ? (values.supervisionHoursNeeded ?? '')
      : undefined,
    // Medical Director preferences — the backend clears the md* columns itself
    // when the submitted needs no longer include Medical Director.
    mdPreferredOccupation: values.mdPreferredOccupation,
    mdPreferredSpecialty: values.mdPreferredSpecialty ?? '',
    mdHowSoonLooking: values.mdHowSoonLooking || undefined,
    mdLookingDate:
      values.mdHowSoonLooking === 'CUSTOM_DATE' ? values.mdLookingDate || undefined : undefined,
    mdMonthlyBudget: values.mdMonthlyBudget,
    // Combined profiles have their own MD description; an MD-only profile
    // reuses the About description (mirrors the signup payload builder)
    mdIdealDescription: values.typeOfSupervisorNeeded
      ? values.mdIdealDescription?.trim() || undefined
      : values.idealSupervisor.trim() || undefined,
    introduction: values.introduction.trim(),
    uploadProfilePhoto:
      values.uploadProfilePhoto instanceof File ? values.uploadProfilePhoto : undefined,
  }
}
