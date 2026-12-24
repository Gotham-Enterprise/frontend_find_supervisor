import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  fetchPublicSupervisees,
  isPublicPreceptee,
  needTypeForDirectory,
  publicSuperviseeDirectoryFor,
  publicSuperviseeProfilePath,
} from '@/lib/api/public-supervisees'
import { BROWSE_PRECEPTEES_PATH, BROWSE_SUPERVISEES_PATH } from '@/lib/seo/routes'

function mockSearchResponse(rows: unknown[]) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ success: true, data: rows, metaData: { totalCount: rows.length } }),
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

const student = {
  id: 'stu-1',
  state: 'TX',
  stateOfLicensure: ['TX'],
  typeOfSupervisorNeeded: ['Preceptor'],
}
const licensed = {
  id: 'sup-1',
  state: 'CA',
  stateOfLicensure: ['CA'],
  typeOfSupervisorNeeded: ['Mental Health Counselors'],
}

describe('fetchPublicSupervisees — needType', () => {
  it('omits needType by default (legacy mixed listing)', async () => {
    const fetchMock = mockSearchResponse([])
    await fetchPublicSupervisees({ limit: 3 })
    const url = new URL(fetchMock.mock.calls[0][0] as string)
    expect(url.searchParams.has('needType')).toBe(false)
  })

  it('forwards the directory scope to the search endpoint', async () => {
    const fetchMock = mockSearchResponse([])
    await fetchPublicSupervisees({ needType: 'preceptee' })
    const url = new URL(fetchMock.mock.calls[0][0] as string)
    expect(url.searchParams.get('needType')).toBe('preceptee')
  })

  it('parses the student fields and preferred preceptor occupation', async () => {
    mockSearchResponse([
      {
        ...student,
        fullName: 'Dee D',
        schoolName: 'UT Health',
        degreeProgram: 'BS Dental Hygiene',
        expectedGraduation: '2027-05-15T00:00:00.000Z',
        clinicalHoursRequired: 240,
        rotationStartDate: '2027-01-10T00:00:00.000Z',
        rotationEndDate: null,
        preferredSupervisorOccupation: 'Dentist',
      },
      { ...licensed, fullName: 'Sam S', title: 'AMFT' },
    ])
    const { supervisees } = await fetchPublicSupervisees({ needType: 'preceptee' })
    expect(supervisees[0]).toMatchObject({
      schoolName: 'UT Health',
      degreeProgram: 'BS Dental Hygiene',
      expectedGraduation: '2027-05-15T00:00:00.000Z',
      clinicalHoursRequired: 240,
      rotationStartDate: '2027-01-10T00:00:00.000Z',
      rotationEndDate: null,
      preferredSupervisorOccupation: 'Dentist',
    })
    // Older backends without the fields → safe empties, never undefined.
    expect(supervisees[1]).toMatchObject({
      schoolName: '',
      degreeProgram: '',
      expectedGraduation: null,
      clinicalHoursRequired: null,
      preferredSupervisorOccupation: '',
    })
  })
})

describe('directory helpers', () => {
  it('detects students by the Preceptor need (case-insensitive)', () => {
    expect(isPublicPreceptee(student)).toBe(true)
    expect(isPublicPreceptee({ typeOfSupervisorNeeded: ['preceptor'] })).toBe(true)
    expect(isPublicPreceptee(licensed)).toBe(false)
    expect(isPublicPreceptee({ typeOfSupervisorNeeded: [] })).toBe(false)
  })

  it('routes students to /browse-preceptees and everyone else to /browse-supervisees', () => {
    expect(publicSuperviseeDirectoryFor(student)).toBe(BROWSE_PRECEPTEES_PATH)
    expect(publicSuperviseeDirectoryFor(licensed)).toBe(BROWSE_SUPERVISEES_PATH)
  })

  it('maps a directory to the needType its listing sends', () => {
    expect(needTypeForDirectory(BROWSE_PRECEPTEES_PATH)).toBe('preceptee')
    expect(needTypeForDirectory(BROWSE_SUPERVISEES_PATH)).toBe('supervisee')
  })

  it('builds the canonical profile path under the right directory', () => {
    expect(publicSuperviseeProfilePath(student)).toBe('/browse-preceptees/texas/stu-1')
    expect(publicSuperviseeProfilePath(licensed)).toBe('/browse-supervisees/california/sup-1')
    // A state-page context wins over the derived state.
    expect(publicSuperviseeProfilePath(student, 'florida')).toBe('/browse-preceptees/florida/stu-1')
  })

  it('returns null when no state can be derived', () => {
    expect(publicSuperviseeProfilePath({ ...student, state: '', stateOfLicensure: [] })).toBeNull()
  })
})
