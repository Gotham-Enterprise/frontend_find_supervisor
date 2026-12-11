import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type * as PublicSuperviseesApi from '@/lib/api/public-supervisees'
import type { PublicSupervisorSearchResult } from '@/lib/api/public-supervisors'

import { assertPublicDataAvailable, BrowseTeasers } from '../browse-teasers'

vi.mock('@/lib/api/public-supervisors', () => ({ fetchPublicSupervisors: vi.fn() }))
// Keep the directory helpers (SuperviseeCard uses them for its profile link);
// only the network call is mocked.
vi.mock('@/lib/api/public-supervisees', async (importOriginal) => ({
  ...(await importOriginal<typeof PublicSuperviseesApi>()),
  fetchPublicSupervisees: vi.fn(),
}))

const { fetchPublicSupervisors } = await import('@/lib/api/public-supervisors')
const { fetchPublicSupervisees } = await import('@/lib/api/public-supervisees')

const meta = { totalCount: 0, totalPages: 0, currentPage: 1, hasNextPage: false }

function supervisorResult(
  overrides: Partial<PublicSupervisorSearchResult> = {},
): PublicSupervisorSearchResult {
  return { ok: true, supervisors: [], meta, ...overrides }
}

function superviseeResult(
  overrides: Partial<PublicSuperviseesApi.PublicSuperviseeSearchResult> = {},
): PublicSuperviseesApi.PublicSuperviseeSearchResult {
  return { ok: true, supervisees: [], meta, ...overrides }
}

const superviseeRow = {
  id: 'sup-1',
  fullName: 'Jane D',
  location: 'Austin, TX',
  city: 'Austin',
  state: 'TX',
  profilePhotoUrl: '',
  occupation: 'Counselor',
  specialty: '',
  title: '',
  preferredFormat: 'VIRTUAL',
  howSoonLooking: '',
  typeOfSupervisorNeeded: [],
  stateOfLicensure: ['TX'],
  idealSupervisor: '',
  budgetRangeType: '',
  budgetRangeStart: 0,
  budgetRangeEnd: 0,
} as unknown as PublicSuperviseesApi.PublicSuperviseeSearchResult['supervisees'][number]

const precepteeRow = {
  ...superviseeRow,
  id: 'stu-1',
  fullName: 'Dee D',
  occupation: 'Dental Hygiene Student',
  typeOfSupervisorNeeded: ['Preceptor'],
  preferredSupervisorOccupation: 'Dentist',
  schoolName: 'UT Health',
  degreeProgram: 'BS Dental Hygiene',
} as unknown as PublicSuperviseesApi.PublicSuperviseeSearchResult['supervisees'][number]

afterEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('assertPublicDataAvailable', () => {
  it('does nothing when every call succeeded', () => {
    expect(() =>
      assertPublicDataAvailable({ supervisors: true, supervisees: true }, 'production'),
    ).not.toThrow()
  })

  it('throws in production so a failed API call is never cached as a blank homepage', () => {
    expect(() =>
      assertPublicDataAvailable({ supervisors: false, supervisees: true }, 'production'),
    ).toThrow(/Public API unavailable for: supervisors/)
  })

  it('only warns outside production so local dev keeps working with the backend down', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() =>
      assertPublicDataAvailable({ supervisors: false, supervisees: false }, 'development'),
    ).not.toThrow()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('supervisors, supervisees'))
  })
})

describe('BrowseTeasers', () => {
  it('renders nothing when the API answered with zero rows everywhere', async () => {
    vi.mocked(fetchPublicSupervisors).mockResolvedValue(supervisorResult())
    vi.mocked(fetchPublicSupervisees).mockResolvedValue(superviseeResult())

    const { container } = render(await BrowseTeasers())

    expect(container).toBeEmptyDOMElement()
  })

  it('hides only the blocks with no rows and shows the rest', async () => {
    vi.mocked(fetchPublicSupervisors).mockResolvedValue(supervisorResult())
    // Calls are issued in order: supervisees (needType=supervisee), then preceptees.
    vi.mocked(fetchPublicSupervisees)
      .mockResolvedValueOnce(superviseeResult({ supervisees: [superviseeRow] }))
      .mockResolvedValueOnce(superviseeResult())

    render(await BrowseTeasers())

    expect(
      screen.getByRole('heading', { name: 'Supervisees Looking for Supervision' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Featured Supervisors' })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Preceptees Looking for a Rotation' }),
    ).not.toBeInTheDocument()
  })

  it('fetches supervisees and preceptees as separate directories', async () => {
    vi.mocked(fetchPublicSupervisors).mockResolvedValue(supervisorResult())
    vi.mocked(fetchPublicSupervisees)
      .mockResolvedValueOnce(superviseeResult())
      .mockResolvedValueOnce(superviseeResult({ supervisees: [precepteeRow] }))

    render(await BrowseTeasers())

    const needTypes = vi
      .mocked(fetchPublicSupervisees)
      .mock.calls.map(([params]) => params?.needType)
    expect(needTypes).toEqual(['supervisee', 'preceptee'])
    expect(
      screen.getByRole('heading', { name: 'Preceptees Looking for a Rotation' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See More Preceptees' })).toHaveAttribute(
      'href',
      '/browse-preceptees',
    )
    // The student card links into the preceptee directory.
    expect(screen.getByRole('link', { name: 'View Profile' })).toHaveAttribute(
      'href',
      '/browse-preceptees/texas/stu-1',
    )
  })

  it('throws in production when any public API call failed', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.mocked(fetchPublicSupervisors).mockResolvedValue(supervisorResult({ ok: false }))
    vi.mocked(fetchPublicSupervisees).mockResolvedValue(superviseeResult())

    await expect(BrowseTeasers()).rejects.toThrow(/Public API unavailable/)
    vi.unstubAllEnvs()
  })
})
