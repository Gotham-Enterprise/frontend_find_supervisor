import { beforeEach, describe, expect, it, vi } from 'vitest'

import { type SupervisorFormValues, supervisorStep2Schema } from '@/components/Signup/schema'
import { supervisorFieldRules } from '@/components/Signup/supervisorFieldRules'
import { apiClient } from '@/lib/api/client'
import { updateSupervisorProfile } from '@/lib/api/supervisor-profile'

vi.mock('@/lib/api/client', () => ({ apiClient: { put: vi.fn() } }))

const licenseEntry = {
  licenseType: 'LPC',
  licenseNumber: 'A1',
  state: 'TX',
  licenseExpiration: '2099-01-01',
}

/** Fully valid step 2 apart from the empty certifications, so conditional rules run. */
const step2Values = (supervisorType: string, degreeType: string) => ({
  supervisorType,
  supervisorOccupationId: 'occupation-1',
  supervisorSpecialtyId: '',
  degreeType,
  licenses: [licenseEntry],
  npiNumber: '',
  certifications: [],
  yearsOfExperience: '5',
  licenseDoc: new File(['x'], 'license.pdf', { type: 'application/pdf' }),
})

describe('certifications are optional at signup', () => {
  it.each([
    ['Mental Health Counselors', ''],
    ['Supervising Physician', 'MD'],
    ['Collaborating Physician', 'DO'],
    ['Preceptor', ''],
  ])('%s passes the credentials step without any', (supervisorType, degreeType) => {
    const values = step2Values(supervisorType, degreeType)
    expect(supervisorStep2Schema.safeParse(values).success).toBe(true)
    expect(
      supervisorFieldRules('certifications').validate(
        [],
        values as unknown as SupervisorFormValues,
      ),
    ).toBe(true)
  })

  it('still enforces the other conditional credentials', () => {
    const values = step2Values('Mental Health Counselors', '')
    const result = supervisorStep2Schema.safeParse({
      ...values,
      licenses: [{ ...licenseEntry, licenseType: '' }],
    })
    expect(result.success).toBe(false)
  })
})

describe('updateSupervisorProfile certification payload', () => {
  const put = vi.mocked(apiClient.put)
  const sentValues = () => (put.mock.calls[0][1] as FormData).getAll('certification')

  beforeEach(() => {
    put.mockReset()
    put.mockResolvedValue({ data: { data: {} } })
  })

  it('sends an empty value when all certifications are removed', async () => {
    await updateSupervisorProfile({ certification: [] })
    expect(sentValues()).toEqual([''])
  })

  it('sends each selected certification', async () => {
    await updateSupervisorProfile({ certification: ['CBT', 'EMDR'] })
    expect(sentValues()).toEqual(['CBT', 'EMDR'])
  })

  it('omits the field when it is not part of the update', async () => {
    await updateSupervisorProfile({})
    expect(sentValues()).toEqual([])
  })
})
