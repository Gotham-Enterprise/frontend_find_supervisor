'use client'

import { useMutation } from '@tanstack/react-query'

import { fetchRateSuggestion } from '@/lib/api/rate-suggestion'

export function useRateSuggestion() {
  return useMutation({ mutationFn: fetchRateSuggestion })
}
