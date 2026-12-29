'use client'

import { useEffect } from 'react'

import { recordCampaignVisit } from '@/lib/analytics/campaign-visit'

/** Runs once per page load; landings from ads and campaigns are full page loads. */
export function CampaignVisitTracker() {
  useEffect(() => {
    void recordCampaignVisit()
  }, [])
  return null
}
