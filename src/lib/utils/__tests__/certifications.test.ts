import { describe, expect, it } from 'vitest'

import {
  getDisplayCertifications,
  resolveCertificationSelection,
  sortCertificationOptions,
} from '@/lib/utils/certifications'

describe('resolveCertificationSelection', () => {
  it('clears the other certifications when None is picked', () => {
    expect(resolveCertificationSelection(['CBT', 'DBT'], ['CBT', 'DBT', 'NONE'])).toEqual(['NONE'])
  })

  it('clears None when a certification is picked', () => {
    expect(resolveCertificationSelection(['NONE'], ['NONE', 'HYPNOTHERAPY'])).toEqual([
      'HYPNOTHERAPY',
    ])
  })

  it('leaves every other change as is', () => {
    expect(resolveCertificationSelection([], ['NONE'])).toEqual(['NONE'])
    expect(resolveCertificationSelection(['NONE'], [])).toEqual([])
    expect(resolveCertificationSelection(['CBT'], ['CBT', 'DBT'])).toEqual(['CBT', 'DBT'])
  })
})

describe('getDisplayCertifications', () => {
  it('hides None and tolerates missing values', () => {
    expect(getDisplayCertifications(['NONE'])).toEqual([])
    expect(getDisplayCertifications(['CBT', 'NONE'])).toEqual(['CBT'])
    expect(getDisplayCertifications(undefined)).toEqual([])
  })
})

describe('sortCertificationOptions', () => {
  it('puts None first, then sorts by label without mutating the input', () => {
    const options = [
      { label: 'Play Therapy', value: 'PLAY_THERAPY' },
      { label: 'Hypnotherapy', value: 'HYPNOTHERAPY' },
      { label: 'None', value: 'NONE' },
    ]
    expect(sortCertificationOptions(options).map((o) => o.value)).toEqual([
      'NONE',
      'HYPNOTHERAPY',
      'PLAY_THERAPY',
    ])
    expect(options[0].value).toBe('PLAY_THERAPY')
  })
})
