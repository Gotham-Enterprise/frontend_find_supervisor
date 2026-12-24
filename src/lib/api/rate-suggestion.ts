import { apiClient } from './client'

export type RateSuggestionInput = {
  supervisorType: string
  occupation: string
  specialty?: string
  yearsOfExperience?: string
  city: string
  state: string
  zipcode: string
}

export type RateSuggestion = {
  /** Decided by the backend: MONTHLY for Medical Directors, HOURLY for everyone else. */
  feeType: 'HOURLY' | 'MONTHLY'
  rateLow: number
  rateHigh: number
  suggestedRate: number
  reasoning: string
}

/** AI rate estimate for any supervisor category. Public, since signup has no account yet. */
export async function fetchRateSuggestion(input: RateSuggestionInput): Promise<RateSuggestion> {
  const { data } = await apiClient.post<{ success: boolean; data: RateSuggestion }>(
    '/ai/public/supervision-rate-suggestion',
    input,
  )
  return data.data
}
