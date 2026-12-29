import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest'

import { apiClient } from '@/lib/api/client'

import { readCampaignParams, recordCampaignVisit } from './campaign-visit'

let post: MockInstance<typeof apiClient.post>

beforeEach(() => {
  post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} })
})

afterEach(() => {
  window.history.replaceState(null, '', '/')
  vi.restoreAllMocks()
})

const arriveFrom = (referrer: string) =>
  vi.spyOn(document, 'referrer', 'get').mockReturnValue(referrer)

describe('readCampaignParams', () => {
  it('keeps only campaign parameters', () => {
    expect(readCampaignParams('?utm_source=news&gclid=abc&role=supervisor')).toEqual({
      utmSource: 'news',
      gclid: 'abc',
    })
  })

  it('returns null when there are none', () => {
    expect(readCampaignParams('?role=supervisor&utm_source=')).toBeNull()
  })
})

describe('recordCampaignVisit', () => {
  it('reports a campaign landing', async () => {
    window.history.replaceState(null, '', '/preceptors?fbclid=abc')
    await recordCampaignVisit()
    expect(post).toHaveBeenCalledExactlyOnceWith(
      '/supervision/campaign-visits',
      expect.objectContaining({ fbclid: 'abc', landingPath: '/preceptors' }),
    )
  })

  it('reports a visit from a search engine or another site', async () => {
    window.history.replaceState(null, '', '/medical-directors')
    arriveFrom('https://www.google.com/')
    await recordCampaignVisit()
    expect(post).toHaveBeenCalledExactlyOnceWith('/supervision/campaign-visits', {
      landingPath: '/medical-directors',
      referrer: 'https://www.google.com/',
    })
  })

  it.each(['', `${window.location.origin}/login`])(
    'stays quiet when coming from "%s"',
    async (referrer) => {
      window.history.replaceState(null, '', '/signup?role=supervisor')
      arriveFrom(referrer)
      await recordCampaignVisit()
      expect(post).not.toHaveBeenCalled()
    },
  )

  it('ignores API failures', async () => {
    window.history.replaceState(null, '', '/?gclid=abc')
    post.mockRejectedValue(new Error('offline'))
    await expect(recordCampaignVisit()).resolves.toBeUndefined()
  })
})
