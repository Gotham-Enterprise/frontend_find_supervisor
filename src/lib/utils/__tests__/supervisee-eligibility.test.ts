import { describe, expect, it } from 'vitest'

import type { SupervisorTypeData } from '@/lib/api/options'
import {
  BEHAVIOR_ANALYSIS_SUPERVISEE_OCCUPATIONS,
  BEHAVIOR_ANALYST_SUPERVISOR_OCCUPATION,
  filterPrecepteeOccupationOptions,
  filterSuperviseeOccupationOptions,
  filterSupervisorOccupationsForSupervisee,
  getEligiblePreceptorOccupations,
  getEligibleSupervisorTypes,
  groupSuperviseeOccupationOptions,
  hasCompletedEligibilityFields,
  isAllowedSuperviseeOccupation,
  isBehaviorAnalysisSuperviseeOccupation,
  isMentalHealthSupervisorTypeValue,
  isOccupationPairingAllowed,
  isPrecepteeOccupation,
  isPreceptorOccupationEligibleForPreceptee,
  isPreceptorType,
  isSupervisorTypeEligibleForSupervisee,
  PRECEPTEE_OCCUPATIONS,
  PRECEPTOR_OCCUPATIONS,
  PSYCHOLOGIST_SUPERVISOR_OCCUPATION,
  PSYCHOLOGY_SUPERVISEE_OCCUPATIONS,
  reconcileSelectedSupervisorType,
  SUPERVISEE_ALLOWED_OCCUPATIONS,
  supervisionTypeDisplayLabel,
} from '@/lib/utils/supervisee-eligibility'

function makeType(code: string, name: string): SupervisorTypeData {
  return { id: code.toLowerCase(), code, name, occupations: [] }
}

const collaboratingPhysician = makeType('COLLABORATING_PHYSICIAN', 'Collaborating Physician')
const supervisingPhysician = makeType('SUPERVISING_PHYSICIAN', 'Supervising Physician')
const mentalHealthCounselors = makeType('MENTAL_HEALTH_COUNSELORS', 'Mental Health Counselors')
const medicalDirector = makeType('MEDICAL_DIRECTOR', 'Medical Director')

const ALL_TYPES = [
  collaboratingPhysician,
  supervisingPhysician,
  mentalHealthCounselors,
  medicalDirector,
]

const MENTAL_HEALTH_OCCUPATIONS = SUPERVISEE_ALLOWED_OCCUPATIONS.filter(
  (name) =>
    name !== 'Physician Assistant' && name !== 'Nurse Practitioner' && !isPrecepteeOccupation(name),
)
const preceptor = { code: 'PRECEPTOR', name: 'Preceptor' }

describe('Nurse Practitioner eligibility', () => {
  it('allows Collaborating Physician for the Nurse Practitioner occupation', () => {
    expect(
      isSupervisorTypeEligibleForSupervisee(collaboratingPhysician, 'Nurse Practitioner'),
    ).toBe(true)
  })

  it('denies Collaborating Physician for other occupations', () => {
    for (const occupation of ['Physician Assistant', 'Associate Marriage and Family Therapist']) {
      expect(isSupervisorTypeEligibleForSupervisee(collaboratingPhysician, occupation)).toBe(false)
    }
  })
})

describe('Physician Assistant eligibility', () => {
  it('allows Supervising Physician for the Physician Assistant occupation', () => {
    expect(isSupervisorTypeEligibleForSupervisee(supervisingPhysician, 'Physician Assistant')).toBe(
      true,
    )
  })

  it('denies Supervising Physician for other occupations', () => {
    for (const occupation of ['Nurse Practitioner', 'Associate Social Worker']) {
      expect(isSupervisorTypeEligibleForSupervisee(supervisingPhysician, occupation)).toBe(false)
    }
  })
})

describe('Mental Health Counselors eligibility (occupation-only)', () => {
  it.each(MENTAL_HEALTH_OCCUPATIONS)('allows the %s occupation', (occupationName) => {
    expect(isSupervisorTypeEligibleForSupervisee(mentalHealthCounselors, occupationName)).toBe(true)
  })

  it('denies NPs and PAs', () => {
    for (const occupation of ['Nurse Practitioner', 'Physician Assistant']) {
      expect(isSupervisorTypeEligibleForSupervisee(mentalHealthCounselors, occupation)).toBe(false)
    }
  })

  it('denies legacy licensed occupations (strict allowlist)', () => {
    for (const occupation of [
      'Mental Health Counselor',
      'Licensed Professional Counselor',
      'Licensed Marriage and Family Therapist',
      'Social Worker',
      'Psychologist',
      'Accountant',
      '',
    ]) {
      expect(isSupervisorTypeEligibleForSupervisee(mentalHealthCounselors, occupation)).toBe(false)
    }
  })
})

describe('Medical Director eligibility', () => {
  it('is available for every occupation', () => {
    for (const occupation of ['Nurse Practitioner', 'Accountant', '']) {
      expect(isSupervisorTypeEligibleForSupervisee(medicalDirector, occupation)).toBe(true)
    }
  })

  it('is excluded from getEligibleSupervisorTypes (requested via checkbox)', () => {
    const eligible = getEligibleSupervisorTypes(ALL_TYPES, 'Nurse Practitioner')
    expect(eligible.map((t) => t.code)).toEqual(['COLLABORATING_PHYSICIAN'])
  })
})

describe('type-code resolution fallbacks', () => {
  it('resolves by display name when the code is missing', () => {
    const noCode = { ...collaboratingPhysician, code: '' }
    expect(isSupervisorTypeEligibleForSupervisee(noCode, 'Accountant')).toBe(false)
    expect(isSupervisorTypeEligibleForSupervisee(noCode, 'Nurse Practitioner')).toBe(true)
  })
})

describe('reconcileSelectedSupervisorType', () => {
  it('clears a selection that became ineligible after an occupation change', () => {
    expect(
      reconcileSelectedSupervisorType(
        'Collaborating Physician',
        ALL_TYPES,
        'Associate Marriage and Family Therapist',
      ),
    ).toBe('')
  })

  it('keeps a selection that is still eligible', () => {
    expect(
      reconcileSelectedSupervisorType('Collaborating Physician', ALL_TYPES, 'Nurse Practitioner'),
    ).toBe('Collaborating Physician')
  })

  it('leaves empty and unknown selections alone', () => {
    expect(reconcileSelectedSupervisorType('', ALL_TYPES, 'Accountant')).toBe('')
    expect(reconcileSelectedSupervisorType('Not Loaded Yet', [], 'Accountant')).toBe(
      'Not Loaded Yet',
    )
  })
})

describe('supervisee occupation allowlist', () => {
  it('allows every occupation on the product allowlist', () => {
    for (const name of SUPERVISEE_ALLOWED_OCCUPATIONS) {
      expect(isAllowedSuperviseeOccupation(name)).toBe(true)
    }
  })

  it('is case- and whitespace-insensitive', () => {
    expect(isAllowedSuperviseeOccupation('  nurse practitioner ')).toBe(true)
    expect(isAllowedSuperviseeOccupation('ASSOCIATE MARRIAGE AND FAMILY THERAPIST')).toBe(true)
  })

  it('rejects occupations that are not supervisees, including licensed-level titles', () => {
    for (const name of [
      'Accountant',
      'Attorney',
      'Registered Nurse',
      'Physician',
      'Mental Health Counselor',
      'Licensed Professional Counselor',
      'Licensed Marriage and Family Therapist',
      'Social Worker',
      'Psychologist',
      '',
    ]) {
      expect(isAllowedSuperviseeOccupation(name)).toBe(false)
    }
  })

  it('filters dropdown options down to the allowlist', () => {
    const options = [
      { label: 'Accountant', value: '79' },
      { label: 'Psychologist', value: '114' },
      { label: 'Associate Marriage and Family Therapist', value: '159' },
      { label: 'Nurse Practitioner', value: '9' },
      { label: 'Attorney', value: '64' },
    ]
    expect(filterSuperviseeOccupationOptions(options).map((o) => o.label)).toEqual([
      'Associate Marriage and Family Therapist',
      'Nurse Practitioner',
    ])
  })

  it('keeps a legacy saved option via the keep predicate', () => {
    const options = [
      { label: 'Accountant', value: '79' },
      { label: 'Licensed Mental Health Counselor Associate', value: '161' },
    ]
    expect(
      filterSuperviseeOccupationOptions(options, (o) => o.value === '79').map((o) => o.label),
    ).toEqual(['Accountant', 'Licensed Mental Health Counselor Associate'])
  })

  it('every mental-health allowlist occupation qualifies for mental-health supervision', () => {
    for (const occupationName of MENTAL_HEALTH_OCCUPATIONS) {
      expect(isSupervisorTypeEligibleForSupervisee(mentalHealthCounselors, occupationName)).toBe(
        true,
      )
    }
  })
})

describe('hasCompletedEligibilityFields', () => {
  it('requires only the occupation', () => {
    expect(hasCompletedEligibilityFields('')).toBe(false)
    expect(hasCompletedEligibilityFields('   ')).toBe(false)
    expect(hasCompletedEligibilityFields('Licensed Associate Counselor')).toBe(true)
  })
})

describe('retired supervisee occupations', () => {
  it.each([
    'Associate Professional Counselor',
    'Associate Professional Clinical Counselor',
    'Associate Licensed Counselor',
    'Clinical Social Work Associate',
  ])('no longer offers %s in the supervisee dropdown', (name) => {
    expect(filterSuperviseeOccupationOptions([{ label: name, value: '1' }])).toEqual([])
  })
})

describe('groupSuperviseeOccupationOptions', () => {
  const np = { label: 'Nurse Practitioner', value: '1' }
  const pa = { label: 'Physician Assistant', value: '2' }
  const lsw = { label: 'Licensed Social Worker', value: '3' }
  const lac = { label: 'Licensed Associate Counselor', value: '4' }

  it('puts Medical (NP + PA) first, then Mental Health', () => {
    const groups = groupSuperviseeOccupationOptions([lsw, np, lac, pa])
    expect(groups.map((g) => g.label)).toEqual(['Medical', 'Mental Health'])
    expect(groups[0].options).toEqual([np, pa])
    expect(groups[1].options).toEqual([lsw, lac])
  })

  it('omits empty groups', () => {
    const groups = groupSuperviseeOccupationOptions([lsw, lac])
    expect(groups.map((g) => g.label)).toEqual(['Mental Health'])
  })

  it('buckets non-allowlisted (kept legacy) occupations under Other', () => {
    const legacy = { label: 'Esthetician', value: '9' }
    const groups = groupSuperviseeOccupationOptions([np, legacy])
    expect(groups.map((g) => g.label)).toEqual(['Medical', 'Other'])
    expect(groups[1].options).toEqual([legacy])
  })

  it('returns no groups for an empty list', () => {
    expect(groupSuperviseeOccupationOptions([])).toEqual([])
  })
})

describe('supervisionTypeDisplayLabel', () => {
  it('keeps current display names, with the Mental Health Counselors override', () => {
    expect(supervisionTypeDisplayLabel('Medical Director')).toBe('Medical Director')
    expect(supervisionTypeDisplayLabel('Supervising Physician')).toBe('Supervising Physician')
    expect(supervisionTypeDisplayLabel('Mental Health Counselors')).toBe(
      'Mental Health Counselor Supervisor',
    )
  })

  it('maps legacy enum codes to the labels the original signup showed', () => {
    expect(supervisionTypeDisplayLabel('PRECEPTOR')).toBe('Preceptor')
    expect(supervisionTypeDisplayLabel('COLLABORATING_PHYSICIAN')).toBe('Collaborating Physician')
    expect(supervisionTypeDisplayLabel('LPC_SUPERVISOR')).toBe('LPC Supervisor')
    expect(supervisionTypeDisplayLabel('LICSW_SUPERVISOR')).toBe('LICSW Supervisor')
    expect(supervisionTypeDisplayLabel('ACS')).toBe('Approved Clinical Supervisor (ACS)')
    expect(supervisionTypeDisplayLabel('BOARD_APPROVED_SUPERVISOR')).toBe(
      'Board Approved Supervisor',
    )
  })

  it('routes legacy MENTAL_HEALTH_COUNSELORS through the display override', () => {
    expect(supervisionTypeDisplayLabel('MENTAL_HEALTH_COUNSELORS')).toBe(
      'Mental Health Counselor Supervisor',
    )
  })

  it('humanizes unlisted enum codes instead of leaking them raw', () => {
    expect(supervisionTypeDisplayLabel('SOME_OLD_TYPE')).toBe('Some Old Type')
  })
})

describe('Preceptor / preceptee (student) eligibility', () => {
  it('lets only student occupations request a Preceptor', () => {
    for (const student of PRECEPTEE_OCCUPATIONS) {
      expect(isSupervisorTypeEligibleForSupervisee(preceptor, student)).toBe(true)
    }
    for (const licensed of [
      'Nurse Practitioner',
      'Physician Assistant',
      ...MENTAL_HEALTH_OCCUPATIONS,
    ]) {
      expect(isSupervisorTypeEligibleForSupervisee(preceptor, licensed)).toBe(false)
    }
  })

  it('closes every other type (including Medical Director and unknown types) to students', () => {
    for (const student of PRECEPTEE_OCCUPATIONS) {
      for (const type of ALL_TYPES) {
        expect(isSupervisorTypeEligibleForSupervisee(type, student)).toBe(false)
      }
      expect(isSupervisorTypeEligibleForSupervisee({ code: 'FUTURE_TYPE' }, student)).toBe(false)
    }
  })

  it('keeps student names distinct from the licensed NP/PA occupations', () => {
    expect(
      isSupervisorTypeEligibleForSupervisee(collaboratingPhysician, 'Nurse Practitioner Student'),
    ).toBe(false)
    expect(
      isSupervisorTypeEligibleForSupervisee(supervisingPhysician, 'Physician Assistant Student'),
    ).toBe(false)
    expect(isPrecepteeOccupation('Nurse Practitioner')).toBe(false)
  })

  it('maps each student to its preceptor professions (CEO-approved matrix)', () => {
    const expected: Record<string, string[]> = {
      'Nurse Practitioner Student': ['Nurse Practitioner', 'Physician'],
      'Physician Assistant Student': ['Physician', 'Nurse Practitioner'],
      'Physical Therapy Student': ['Physical Therapist'],
      'Physical Therapist Assistant Student': ['Physical Therapist'],
      'Dental Hygiene Student': ['Dentist'],
      'Dental Assistant Student': ['Dentist'],
      'Occupational Therapy Assistant Student': ['Occupational Therapist'],
      'Speech Language Pathology Student': ['Speech Language Pathologist'],
      'Pharmacy Student': ['Pharmacist'],
    }
    expect(new Set(PRECEPTEE_OCCUPATIONS)).toEqual(new Set(Object.keys(expected)))
    for (const [student, preceptors] of Object.entries(expected)) {
      expect(getEligiblePreceptorOccupations(student)).toEqual(preceptors)
      for (const occupation of Object.values(PRECEPTOR_OCCUPATIONS)) {
        expect(isPreceptorOccupationEligibleForPreceptee(occupation, student)).toBe(
          preceptors.includes(occupation),
        )
      }
    }
    expect(isPreceptorOccupationEligibleForPreceptee(' dentist ', 'DENTAL HYGIENE STUDENT')).toBe(
      true,
    )
    expect(getEligiblePreceptorOccupations('Nurse Practitioner')).toEqual([])
    expect(Object.values(PRECEPTOR_OCCUPATIONS)).not.toContain('Physician Assistant')
  })

  it('splits the occupation dropdowns: students only in the preceptee flow, never in the supervisee flow', () => {
    const options = [
      { label: 'Nurse Practitioner', value: '1' },
      { label: 'Pharmacy Student', value: '2' },
      { label: 'Associate Social Worker', value: '3' },
      { label: 'Accountant', value: '4' },
    ]
    expect(filterSuperviseeOccupationOptions(options).map((o) => o.label)).toEqual([
      'Nurse Practitioner',
      'Associate Social Worker',
    ])
    expect(filterPrecepteeOccupationOptions(options).map((o) => o.label)).toEqual([
      'Pharmacy Student',
    ])
    expect(groupSuperviseeOccupationOptions(options).map((g) => g.label)).toEqual([
      'Medical',
      'Mental Health',
      'Students',
      'Other',
    ])
  })

  it('keeps Preceptor out of the regular "Type of Supervision Needed" dropdown', () => {
    const types = [...ALL_TYPES, preceptor] as never[]
    expect(isPreceptorType(preceptor)).toBe(true)
    expect(getEligibleSupervisorTypes(types, 'Pharmacy Student')).toEqual([])
  })
})

describe('behavior analysis (BCBA ↔ BCaBA / RBT)', () => {
  const MHC = 'Mental Health Counselors'
  const LCSW = 'Licensed Clinical Social Worker Supervisors'
  const RBT = 'Registered Behavior Technician'
  const BCABA = 'Board Certified Assistant Behavior Analyst'
  const AMFT = 'Associate Marriage and Family Therapist'

  it('allowlists BCaBA and RBT as supervisee occupations eligible for Mental Health Counselors', () => {
    expect(BEHAVIOR_ANALYSIS_SUPERVISEE_OCCUPATIONS).toEqual([BCABA, RBT])
    for (const name of BEHAVIOR_ANALYSIS_SUPERVISEE_OCCUPATIONS) {
      expect(isAllowedSuperviseeOccupation(name)).toBe(true)
      expect(isBehaviorAnalysisSuperviseeOccupation(name)).toBe(true)
      expect(isPrecepteeOccupation(name)).toBe(false)
      expect(isSupervisorTypeEligibleForSupervisee(mentalHealthCounselors, name)).toBe(true)
      expect(isSupervisorTypeEligibleForSupervisee(medicalDirector, name)).toBe(true)
      expect(isSupervisorTypeEligibleForSupervisee(collaboratingPhysician, name)).toBe(false)
      expect(isSupervisorTypeEligibleForSupervisee(supervisingPhysician, name)).toBe(false)
    }
    expect(isBehaviorAnalysisSuperviseeOccupation(AMFT)).toBe(false)
  })

  it('groups BCaBA and RBT under "Behavior Analysis"', () => {
    const groups = groupSuperviseeOccupationOptions([
      { label: RBT },
      { label: AMFT },
      { label: 'Nurse Practitioner' },
      { label: BCABA },
    ])
    expect(groups.map((g) => g.label)).toEqual(['Medical', 'Mental Health', 'Behavior Analysis'])
    expect(groups[2]?.options.map((o) => o.label)).toEqual([RBT, BCABA])
  })

  it('recognizes the Mental Health Counselors type by name and legacy code', () => {
    expect(isMentalHealthSupervisorTypeValue(MHC)).toBe(true)
    expect(isMentalHealthSupervisorTypeValue('MENTAL_HEALTH_COUNSELORS')).toBe(true)
    expect(isMentalHealthSupervisorTypeValue('Medical Director')).toBe(false)
    expect(isMentalHealthSupervisorTypeValue(null)).toBe(false)
  })

  it('pairs BCBA supervisors only with BCaBA / RBT, and leaves other types alone', () => {
    const pair = (
      supervisorType: string | null,
      supervisorOccupation: string | null,
      superviseeOccupation: string | undefined,
    ) =>
      isOccupationPairingAllowed({
        supervisorType,
        supervisorOccupation,
        superviseeOccupation,
      })
    const BCBA = BEHAVIOR_ANALYST_SUPERVISOR_OCCUPATION

    expect(pair(MHC, BCBA, RBT)).toBe(true)
    expect(pair(MHC, BCBA, BCABA)).toBe(true)
    expect(pair(MHC, BCBA, AMFT)).toBe(false)
    expect(pair(MHC, BCBA, undefined)).toBe(false)
    expect(pair(MHC, LCSW, RBT)).toBe(false)
    expect(pair('MENTAL_HEALTH_COUNSELORS', LCSW, BCABA)).toBe(false)
    expect(pair(MHC, LCSW, AMFT)).toBe(true)
    expect(pair('Medical Director', 'Medical Director', RBT)).toBe(true)
    expect(pair(null, null, AMFT)).toBe(true)
  })

  it('narrows the desired-supervisor occupation options by the pairing', () => {
    const occupations = [
      { name: LCSW },
      { name: 'Psychologist Supervisors' },
      { name: BEHAVIOR_ANALYST_SUPERVISOR_OCCUPATION },
    ]
    const names = (superviseeOccupation: string) =>
      filterSupervisorOccupationsForSupervisee(
        mentalHealthCounselors,
        occupations,
        superviseeOccupation,
      ).map((o) => o.name)

    expect(names(RBT)).toEqual([BEHAVIOR_ANALYST_SUPERVISOR_OCCUPATION])
    expect(names(BCABA)).toEqual([BEHAVIOR_ANALYST_SUPERVISOR_OCCUPATION])
    expect(names(AMFT)).toEqual([LCSW, 'Psychologist Supervisors'])
    // Other types keep every occupation, whoever the supervisee is.
    const mdOccupations = [{ name: 'Medical Director' }]
    expect(filterSupervisorOccupationsForSupervisee(medicalDirector, mdOccupations, RBT)).toEqual(
      mdOccupations,
    )
  })
})

describe('psychology supervisees (→ Psychologist only, one-way)', () => {
  const MHC = 'Mental Health Counselors'
  const LCSW = 'Licensed Clinical Social Worker Supervisors'
  const AMFT = 'Associate Marriage and Family Therapist'

  it('offers the four psychology occupations under "Mental Health"', () => {
    expect(PSYCHOLOGY_SUPERVISEE_OCCUPATIONS).toEqual([
      'Psychologist Intern',
      'Psychologist Trainee',
      'Provisionally Licensed Psychologist',
      'Psychologist Associate',
    ])
    const options = PSYCHOLOGY_SUPERVISEE_OCCUPATIONS.map((label) => ({ label }))
    expect(filterSuperviseeOccupationOptions(options)).toEqual(options)
    expect(groupSuperviseeOccupationOptions(options)).toEqual([{ label: 'Mental Health', options }])
    for (const name of PSYCHOLOGY_SUPERVISEE_OCCUPATIONS) {
      expect(isSupervisorTypeEligibleForSupervisee(mentalHealthCounselors, name)).toBe(true)
      expect(isSupervisorTypeEligibleForSupervisee(medicalDirector, name)).toBe(true)
      expect(isSupervisorTypeEligibleForSupervisee(collaboratingPhysician, name)).toBe(false)
    }
  })

  it('no longer offers the renamed "Licensed Psychological Associate"', () => {
    expect(isAllowedSuperviseeOccupation('Licensed Psychological Associate')).toBe(false)
  })

  it('pairs them with a Psychologist only, while a Psychologist keeps everyone else', () => {
    const pair = (
      supervisorType: string | null,
      supervisorOccupation: string | null,
      superviseeOccupation: string,
    ) => isOccupationPairingAllowed({ supervisorType, supervisorOccupation, superviseeOccupation })

    for (const name of PSYCHOLOGY_SUPERVISEE_OCCUPATIONS) {
      expect(pair(MHC, PSYCHOLOGIST_SUPERVISOR_OCCUPATION, name)).toBe(true)
      expect(pair(MHC, LCSW, name)).toBe(false)
      expect(pair('MENTAL_HEALTH_COUNSELORS', LCSW, name)).toBe(false)
      expect(pair(MHC, null, name)).toBe(false)
      expect(pair(MHC, BEHAVIOR_ANALYST_SUPERVISOR_OCCUPATION, name)).toBe(false)
      expect(pair('Medical Director', 'Medical Director', name)).toBe(true)
    }
    expect(pair(MHC, PSYCHOLOGIST_SUPERVISOR_OCCUPATION, AMFT)).toBe(true)
  })

  it('narrows the desired-supervisor occupation options to Psychologist', () => {
    const occupations = [
      { name: LCSW },
      { name: PSYCHOLOGIST_SUPERVISOR_OCCUPATION },
      { name: BEHAVIOR_ANALYST_SUPERVISOR_OCCUPATION },
    ]
    for (const name of PSYCHOLOGY_SUPERVISEE_OCCUPATIONS) {
      expect(
        filterSupervisorOccupationsForSupervisee(mentalHealthCounselors, occupations, name),
      ).toEqual([{ name: PSYCHOLOGIST_SUPERVISOR_OCCUPATION }])
    }
  })
})
