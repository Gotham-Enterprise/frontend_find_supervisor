'use client'

import { Check, Sparkles } from 'lucide-react'

import { RateSuggestionLoader } from '@/components/forms/RateSuggestionLoader'
import { Button } from '@/components/ui/button'
import type {
  RateSuggestion as RateSuggestionData,
  RateSuggestionInput,
} from '@/lib/api/rate-suggestion'
import { useRateSuggestion } from '@/lib/hooks/useRateSuggestion'
import { parseApiError } from '@/lib/utils/error-parser'

const ZIPCODE_PATTERN = /^\d{5}(-\d{4})?$/

const formatDollars = (amount: number) => `$${amount.toLocaleString('en-US')}`

type RateSuggestionProps = {
  /** Current form values; the button stays off until the required ones are filled in. */
  input: Required<RateSuggestionInput>
  /** Fee now in the form, so the button can show when the suggestion is in use. */
  currentFee: { amount?: number | null; feeType?: string }
  disabled?: boolean
  /** Called only when the user picks the suggested rate — nothing is filled in on its own. */
  onApply: (suggestion: RateSuggestionData) => void
}

/** "Ask AI" helper under Fee Amount, shared by supervisor signup and profile edit. */
export function RateSuggestion({
  input,
  currentFee,
  disabled = false,
  onApply,
}: RateSuggestionProps) {
  const { mutate, data, error, isPending, variables } = useRateSuggestion()

  const request: RateSuggestionInput = {
    supervisorType: input.supervisorType.trim(),
    occupation: input.occupation.trim(),
    specialty: input.specialty.trim(),
    yearsOfExperience: input.yearsOfExperience.trim(),
    city: input.city.trim(),
    state: input.state.trim(),
    zipcode: input.zipcode.trim(),
  }
  const isReady = Boolean(
    request.supervisorType &&
    request.occupation &&
    request.city &&
    request.state &&
    ZIPCODE_PATTERN.test(request.zipcode),
  )
  // A result only counts for the details it was asked with (profile edit can
  // change them on the same page).
  const isCurrent = JSON.stringify(variables) === JSON.stringify(request)
  const suggestion = isCurrent ? data : undefined
  // Read from the form instead of remembering the click: editing the amount
  // afterwards brings the "Use" button back.
  const isApplied =
    suggestion !== undefined &&
    currentFee.amount === suggestion.suggestedRate &&
    currentFee.feeType === suggestion.feeType
  const suffix = suggestion?.feeType === 'MONTHLY' ? '/month' : '/hr'

  return (
    <div className="space-y-3">
      {/* Same two columns as the fee fields above, so the button sits right under
          Fee Amount (the field it fills in); the result below uses the full width. */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-start-2">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={!isReady || isPending || disabled}
            onClick={() => mutate(request)}
          >
            <Sparkles
              className={isPending ? 'animate-pulse motion-reduce:animate-none' : undefined}
            />
            {isPending ? 'Generating…' : 'Ask AI for Rate Suggestion'}
          </Button>
          {!isReady && (
            <p className="text-xs text-muted-foreground">
              Fill in your occupation, city, state, and zipcode to use this.
            </p>
          )}
        </div>
      </div>

      <div aria-live="polite">
        {isPending && <RateSuggestionLoader />}
        {error && isCurrent && !isPending && (
          <p className="text-sm text-destructive">{parseApiError(error)}</p>
        )}
        {suggestion && !isPending && (
          <div className="animate-in space-y-3 rounded-lg border border-primary/20 bg-primary/5 p-4 duration-500 fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Suggested range</p>
                <p className="text-lg font-semibold">
                  {formatDollars(suggestion.rateLow)} – {formatDollars(suggestion.rateHigh)}
                  {suffix}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant={isApplied ? 'outline' : 'default'}
                className={
                  isApplied ? 'border-primary text-primary disabled:opacity-100' : undefined
                }
                disabled={disabled || isApplied}
                onClick={() => onApply(suggestion)}
              >
                {isApplied && <Check />}
                {isApplied ? 'Using' : 'Use'} {formatDollars(suggestion.suggestedRate)}
                {suffix}
              </Button>
            </div>
            {suggestion.reasoning && <p className="text-sm">{suggestion.reasoning}</p>}
            <p className="text-xs text-muted-foreground">
              This is an AI estimate, not live market data. You decide what to charge.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
