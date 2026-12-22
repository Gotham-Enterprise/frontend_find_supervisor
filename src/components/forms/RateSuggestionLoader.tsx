'use client'

import { Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'

const STEPS = [
  'Reading your details…',
  'Weighing your location and experience…',
  'Working out a fair range…',
] as const
const STEP_DURATION_MS = 1500

/** Shown while the AI answers; same shape as the result card so the form doesn't jump. */
export function RateSuggestionLoader() {
  const [step, setStep] = useState(0)

  // Moves forward once and stays on the last step — a loop would look stuck.
  useEffect(() => {
    if (step >= STEPS.length - 1) return
    const timer = setTimeout(() => setStep(step + 1), STEP_DURATION_MS)
    return () => clearTimeout(timer)
  }, [step])

  return (
    <div className="ai-glow-border rounded-lg p-4">
      <span className="sr-only">Getting a rate suggestion</span>
      <div aria-hidden="true" className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Sparkles className="size-4 animate-pulse motion-reduce:animate-none" />
          </span>
          <p
            key={step}
            className="animate-in fade-in-0 slide-in-from-bottom-1 duration-300 motion-reduce:animate-none"
          >
            <span className="ai-shimmer-text text-sm font-medium">{STEPS[step]}</span>
          </p>
        </div>
        <div className="space-y-2">
          <div className="ai-shimmer-bar h-6 w-40 rounded-md" />
          <div className="ai-shimmer-bar h-3.5 w-full rounded-md" />
          <div className="ai-shimmer-bar h-3.5 w-3/4 rounded-md" />
        </div>
      </div>
    </div>
  )
}
