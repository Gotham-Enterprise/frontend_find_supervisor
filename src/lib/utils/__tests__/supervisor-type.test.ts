import { describe, expect, it } from 'vitest'

import {
  allowedSupervisionFeeTypes,
  hasLegacyMonthlyFee,
  isHourlyOnlySupervisorType,
  PRECEPTOR_SUPERVISOR_TYPE,
} from '@/lib/utils/supervisor-type'

const MEDICAL_DIRECTOR_SUPERVISOR_TYPE = 'Medical Director'

describe('allowedSupervisionFeeTypes', () => {
  it('locks Medical Directors to monthly', () => {
    expect(allowedSupervisionFeeTypes(MEDICAL_DIRECTOR_SUPERVISOR_TYPE)).toEqual(['MONTHLY'])
    expect(allowedSupervisionFeeTypes(MEDICAL_DIRECTOR_SUPERVISOR_TYPE, 'HOURLY')).toEqual([
      'MONTHLY',
    ])
  })

  it('locks Preceptors to hourly, even when a monthly value was saved', () => {
    expect(isHourlyOnlySupervisorType(PRECEPTOR_SUPERVISOR_TYPE)).toBe(true)
    expect(allowedSupervisionFeeTypes(PRECEPTOR_SUPERVISOR_TYPE)).toEqual(['HOURLY'])
    expect(allowedSupervisionFeeTypes(PRECEPTOR_SUPERVISOR_TYPE, 'MONTHLY')).toEqual(['HOURLY'])
  })

  it('keeps hourly for other supervisors unless a legacy monthly fee is saved', () => {
    expect(allowedSupervisionFeeTypes('Mental Health Counselor')).toEqual(['HOURLY'])
    expect(allowedSupervisionFeeTypes('Mental Health Counselor', 'MONTHLY')).toEqual([
      'HOURLY',
      'MONTHLY',
    ])
    expect(hasLegacyMonthlyFee('Mental Health Counselor', 'MONTHLY')).toBe(true)
    expect(hasLegacyMonthlyFee(MEDICAL_DIRECTOR_SUPERVISOR_TYPE, 'MONTHLY')).toBe(false)
  })
})
