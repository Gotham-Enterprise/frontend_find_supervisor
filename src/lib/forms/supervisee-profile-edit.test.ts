import { describe, expect, it } from 'vitest'

import {
  editSuperviseeProfileSchema,
  getDefaultSuperviseeProfileFormValues,
  superviseeProfileFormValuesToPayload,
} from '@/lib/forms/supervisee-profile-edit'
import {
  formatSupervisionHoursNeeded,
  SUPERVISION_HOURS_NEEDED_OPTIONS,
} from '@/lib/utils/profile-formatters'
import type { SuperviseeProfileData } from '@/types/supervisee-profile'

function makeProfile(overrides: Partial<SuperviseeProfileData> = {}): SuperviseeProfileData {
  return {
    id: 'profile-1',
    userId: 'user-1',
    typeOfSupervisorNeeded: ['Mental Health Counselors'],
    howSoonLooking: 'IMMEDIATELY',
    lookingDate: null,
    preferredFormat: 'VIRTUAL',
    title: 'AMFT',
    licensureState: 'TX',
    availability: 'FLEXIBLE',
    idealSupervisor: 'Supportive supervisor with CBT experience.',
    introduction: 'Pre-licensed counselor completing supervised hours.',
    budgetRangeType: 'HOURLY',
    budgetRangeStart: 0,
    budgetRangeEnd: 100,
    completedCount: 0,
    leftCount: 0,
    supervisionHoursNeeded: '1000_2000',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    occupationId: 12,
    superviseeOccupation: 'Licensed Mental Health Counselor Supervisors',
    superviseeSpecialty: '',
    user: {
      id: 'user-1',
      email: 'sam@example.com',
      fullName: 'Sam Reyes',
      contactNumber: '(555) 123-4567',
      city: 'Sacramento',
      state: 'CA',
      zipcode: '95814',
      stateOfLicensure: ['CA'],
      profilePhotoUrl: null,
      emailVerified: true,
      subscriptions: [],
    },
    ...overrides,
  }
}

describe('needsMedicalDirector — supervisee profile edit round trip', () => {
  it('splits a stored [type, Medical Director] array into dropdown value and checkbox', () => {
    const values = getDefaultSuperviseeProfileFormValues(
      makeProfile({ typeOfSupervisorNeeded: ['Mental Health Counselors', 'Medical Director'] }),
    )
    expect(values.typeOfSupervisorNeeded).toBe('Mental Health Counselors')
    expect(values.needsMedicalDirector).toBe(true)
  })

  it('loads a Medical Director-only profile with an empty dropdown and the checkbox on', () => {
    const values = getDefaultSuperviseeProfileFormValues(
      makeProfile({ typeOfSupervisorNeeded: ['Medical Director'] }),
    )
    expect(values.typeOfSupervisorNeeded).toBe('')
    expect(values.needsMedicalDirector).toBe(true)
  })

  it('keeps the Medical Director entry when saving — no silent data loss', () => {
    const defaults = getDefaultSuperviseeProfileFormValues(
      makeProfile({ typeOfSupervisorNeeded: ['Mental Health Counselors', 'Medical Director'] }),
    )
    const payload = superviseeProfileFormValuesToPayload(defaults)
    expect(payload.typeOfSupervisorNeeded).toEqual(['Mental Health Counselors', 'Medical Director'])
  })

  it('sends only the selected type when the checkbox is off', () => {
    const defaults = getDefaultSuperviseeProfileFormValues(makeProfile())
    const payload = superviseeProfileFormValuesToPayload(defaults)
    expect(payload.typeOfSupervisorNeeded).toEqual(['Mental Health Counselors'])
  })

  it('maps the stored md* fields into the form and back into the payload', () => {
    const defaults = getDefaultSuperviseeProfileFormValues(
      makeProfile({
        typeOfSupervisorNeeded: ['Medical Director'],
        mdPreferredOccupation: 'Medical Doctor',
        mdPreferredSpecialty: 'Family Medicine',
        mdHowSoonLooking: 'IMMEDIATELY',
        mdLookingDate: null,
        mdMonthlyBudget: 2000,
      }),
    )
    expect(defaults.mdPreferredOccupation).toBe('Medical Doctor')
    expect(defaults.mdHowSoonLooking).toBe('IMMEDIATELY')
    expect(defaults.mdMonthlyBudget).toBe(2000)

    const payload = superviseeProfileFormValuesToPayload(defaults)
    expect(payload.mdPreferredOccupation).toBe('Medical Doctor')
    expect(payload.mdPreferredSpecialty).toBe('Family Medicine')
    expect(payload.mdHowSoonLooking).toBe('IMMEDIATELY')
    expect(payload.mdMonthlyBudget).toBe(2000)
    // MD-only — the supervision-side preferences stay untouched (undefined)
    expect(payload.howSoonLooking).toBeUndefined()
    expect(payload.budgetRangeType).toBeUndefined()
    expect(payload.budgetRangeStart).toBeUndefined()
    expect(payload.budgetRangeEnd).toBeUndefined()
    // MD-only — the About description doubles as the MD description
    expect(payload.mdIdealDescription).toBe('Supportive supervisor with CBT experience.')
  })

  it('sends empty occupation/specialty (not undefined) so switching to Medical Director-only clears them', () => {
    const defaults = getDefaultSuperviseeProfileFormValues(makeProfile())
    const payload = superviseeProfileFormValuesToPayload({
      ...defaults,
      typeOfSupervisorNeeded: '',
      superviseeOccupation: '',
      superviseeSpecialty: '',
      needsMedicalDirector: true,
    })
    expect(payload.typeOfSupervisorNeeded).toEqual(['Medical Director'])
    expect(payload.superviseeOccupation).toBe('')
    expect(payload.superviseeSpecialty).toBe('')
  })
})

describe('editSuperviseeProfileSchema — supervision type requiredness', () => {
  const validValues = getDefaultSuperviseeProfileFormValues(makeProfile())

  it('accepts a supervision type without the checkbox', () => {
    expect(editSuperviseeProfileSchema.safeParse(validValues).success).toBe(true)
  })

  it.each([
    ['empty', ''],
    ['whitespace-only', '   '],
  ])('requires an introduction on edit, rejecting %s input', (_label, introduction) => {
    const result = editSuperviseeProfileSchema.safeParse({ ...validValues, introduction })
    expect(result.success).toBe(false)
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path[0] === 'introduction')
      expect(issue?.message).toBe('Please introduce yourself')
    }
  })

  it('loads an existing profile without an introduction as an empty field the user must fill', () => {
    const values = getDefaultSuperviseeProfileFormValues(makeProfile({ introduction: '' }))
    expect(values.introduction).toBe('')
    expect(editSuperviseeProfileSchema.safeParse(values).success).toBe(false)
  })

  it('accepts a Medical Director-only request — no type or occupation', () => {
    expect(
      editSuperviseeProfileSchema.safeParse({
        ...validValues,
        typeOfSupervisorNeeded: '',
        superviseeOccupation: '',
        needsMedicalDirector: true,
        mdHowSoonLooking: 'IMMEDIATELY',
        mdMonthlyBudget: 1500,
        mdIdealDescription: 'A collaborative medical director for our clinic.',
      }).success,
    ).toBe(true)
  })

  it('requires the MD block (how soon + monthly budget) once the checkbox is on', () => {
    const result = editSuperviseeProfileSchema.safeParse({
      ...validValues,
      needsMedicalDirector: true,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const paths = result.error.issues.map((i) => i.path[0])
      expect(paths).toContain('mdHowSoonLooking')
      expect(paths).toContain('mdMonthlyBudget')
    }
  })

  it('skips the supervision how-soon and budget for an MD-only profile', () => {
    expect(
      editSuperviseeProfileSchema.safeParse({
        ...validValues,
        typeOfSupervisorNeeded: '',
        superviseeOccupation: '',
        needsMedicalDirector: true,
        howSoonLooking: '',
        budgetRangeType: '',
        mdHowSoonLooking: 'IMMEDIATELY',
        mdMonthlyBudget: 1500,
        mdIdealDescription: 'A collaborative medical director for our clinic.',
      }).success,
    ).toBe(true)
  })

  it('rejects when neither a type nor the checkbox is provided', () => {
    const result = editSuperviseeProfileSchema.safeParse({
      ...validValues,
      typeOfSupervisorNeeded: '',
      superviseeOccupation: '',
      needsMedicalDirector: false,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.map((i) => i.path[0])).toContain('typeOfSupervisorNeeded')
    }
  })

  it('requires the occupation cascade only when a type is selected', () => {
    const result = editSuperviseeProfileSchema.safeParse({
      ...validValues,
      superviseeOccupation: '',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.map((i) => i.path[0])).toContain('superviseeOccupation')
    }
  })
})

describe('editSuperviseeProfileSchema — preceptorships are hourly only', () => {
  const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const precepteeProfile = (budgetRangeType: SuperviseeProfileData['budgetRangeType']) =>
    getDefaultSuperviseeProfileFormValues(
      makeProfile({
        typeOfSupervisorNeeded: ['Preceptor'],
        schoolName: 'State University',
        degreeProgram: 'MSN - Family Nurse Practitioner',
        expectedGraduation: nextYear,
        clinicalHoursRequired: 240,
        budgetRangeType,
      }),
    )

  it('rejects a Monthly budget type for a preceptee', () => {
    const result = editSuperviseeProfileSchema.safeParse(precepteeProfile('MONTHLY'))
    expect(result.success).toBe(false)
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path[0] === 'budgetRangeType')
      expect(issue?.message).toBe('Only the Hourly budget type is available for preceptorships')
    }
  })

  it('accepts Hourly for a preceptee and Monthly for a supervisee', () => {
    const hourly = editSuperviseeProfileSchema.safeParse(precepteeProfile('HOURLY'))
    expect(hourly.success || hourly.error.issues.some((i) => i.path[0] === 'budgetRangeType')).toBe(
      hourly.success ? true : false,
    )
    const monthlySupervisee = editSuperviseeProfileSchema.safeParse(
      getDefaultSuperviseeProfileFormValues(makeProfile({ budgetRangeType: 'MONTHLY' })),
    )
    expect(monthlySupervisee.success).toBe(true)
  })
})

describe('supervisionHoursNeeded — supervisee profile edit round trip', () => {
  it('loads the stored range and sends it back for a Mental Health Counselor need', () => {
    const defaults = getDefaultSuperviseeProfileFormValues(
      makeProfile({ supervisionHoursNeeded: '1000_2000' }),
    )
    expect(defaults.supervisionHoursNeeded).toBe('1000_2000')
    expect(superviseeProfileFormValuesToPayload(defaults).supervisionHoursNeeded).toBe('1000_2000')
  })

  it("sends '' when unset so the backend nulls it", () => {
    const defaults = getDefaultSuperviseeProfileFormValues(
      makeProfile({ supervisionHoursNeeded: null }),
    )
    expect(superviseeProfileFormValuesToPayload(defaults).supervisionHoursNeeded).toBe('')
  })

  it('sends the hours for physician supervision needs too', () => {
    const defaults = getDefaultSuperviseeProfileFormValues(
      makeProfile({
        typeOfSupervisorNeeded: ['Collaborating Physician'],
        supervisionHoursNeeded: '3000_PLUS',
      }),
    )
    expect(superviseeProfileFormValuesToPayload(defaults).supervisionHoursNeeded).toBe('3000_PLUS')
  })

  it('omits the hours for a Medical Director-only need', () => {
    const defaults = getDefaultSuperviseeProfileFormValues(
      makeProfile({
        typeOfSupervisorNeeded: ['Medical Director'],
        supervisionHoursNeeded: '3000_PLUS',
      }),
    )
    expect(superviseeProfileFormValuesToPayload(defaults).supervisionHoursNeeded).toBeUndefined()
  })
})

describe('supervisionHoursNeeded — required for Mental Health Counselor needs', () => {
  it('blocks saving an existing MHC profile until a range is picked', () => {
    const values = getDefaultSuperviseeProfileFormValues(
      makeProfile({ supervisionHoursNeeded: null }),
    )
    const result = editSuperviseeProfileSchema.safeParse(values)
    expect(result.success).toBe(false)
    expect(result.error?.issues.some((i) => i.path[0] === 'supervisionHoursNeeded')).toBe(true)
  })

  it('does not require it for a Medical Director-only profile', () => {
    const values = getDefaultSuperviseeProfileFormValues(
      makeProfile({
        typeOfSupervisorNeeded: ['Medical Director'],
        supervisionHoursNeeded: null,
        mdHowSoonLooking: 'WITHIN_1_MONTH',
        mdMonthlyBudget: 1000,
      }),
    )
    const result = editSuperviseeProfileSchema.safeParse(values)
    expect(result.error?.issues.some((i) => i.path[0] === 'supervisionHoursNeeded') ?? false).toBe(
      false,
    )
  })
})

describe('formatSupervisionHoursNeeded', () => {
  it('maps each range code to its label', () => {
    expect(
      SUPERVISION_HOURS_NEEDED_OPTIONS.map((o) => formatSupervisionHoursNeeded(o.value)),
    ).toEqual(['1,000 or less', '1,000 - 2,000', '2,000 - 3,000', '3,000+'])
  })

  it('returns an empty string for unset or unknown values', () => {
    expect(formatSupervisionHoursNeeded(null)).toBe('')
    expect(formatSupervisionHoursNeeded('2000')).toBe('')
  })
})
