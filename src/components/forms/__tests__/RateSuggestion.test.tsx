import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { fetchRateSuggestion, type RateSuggestion as Suggestion } from '@/lib/api/rate-suggestion'

import { RateSuggestion } from '../RateSuggestion'

vi.mock('@/lib/api/rate-suggestion', () => ({ fetchRateSuggestion: vi.fn() }))
const fetchMock = vi.mocked(fetchRateSuggestion)

const input = {
  supervisorType: 'Preceptor',
  occupation: 'Nurse Practitioner',
  specialty: '',
  yearsOfExperience: '2 – 5 years',
  city: 'Austin',
  state: 'TX',
  zipcode: '73301',
}
const hourly: Suggestion = {
  feeType: 'HOURLY',
  rateLow: 12,
  rateHigh: 20,
  suggestedRate: 16,
  reasoning: 'Austin is a mid-cost metro.',
}

function setup(props: Partial<React.ComponentProps<typeof RateSuggestion>> = {}) {
  const client = new QueryClient()
  const onApply = vi.fn()
  const ui = (next = {}) => (
    <QueryClientProvider client={client}>
      <RateSuggestion input={input} currentFee={{}} onApply={onApply} {...props} {...next} />
    </QueryClientProvider>
  )
  const { rerender } = render(ui())
  return { onApply, update: (next: object) => rerender(ui(next)) }
}

const askButton = () => screen.getByRole('button', { name: /ask ai/i })

describe('RateSuggestion', () => {
  beforeEach(() => fetchMock.mockReset())

  it.each(['supervisorType', 'occupation', 'city', 'state', 'zipcode'])(
    'is disabled without %s',
    (field) => {
      setup({ input: { ...input, [field]: '' } })
      expect(askButton()).toBeDisabled()
    },
  )

  it('shows the range and applies the rate only when chosen', async () => {
    fetchMock.mockResolvedValue(hourly)
    const { onApply } = setup()
    fireEvent.click(askButton())

    expect(await screen.findByText('$12 – $20/hr')).toBeInTheDocument()
    expect(screen.getByText(hourly.reasoning)).toBeInTheDocument()
    expect(onApply).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Use $16/hr' }))
    expect(onApply).toHaveBeenCalledWith(hourly)
  })

  it('shows the AI loader until the answer arrives', async () => {
    let resolve: (value: Suggestion) => void = () => {}
    fetchMock.mockReturnValue(new Promise((r) => (resolve = r)))
    setup()
    fireEvent.click(askButton())

    expect(await screen.findByText('Getting a rate suggestion')).toBeInTheDocument()
    expect(screen.getByText('Reading your details…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Generating…' })).toBeDisabled()

    resolve(hourly)
    expect(await screen.findByText('$12 – $20/hr')).toBeInTheDocument()
    expect(screen.queryByText('Getting a rate suggestion')).not.toBeInTheDocument()
  })

  it('shows Medical Director suggestions per month', async () => {
    fetchMock.mockResolvedValue({
      ...hourly,
      feeType: 'MONTHLY',
      rateLow: 1500,
      rateHigh: 3000,
      suggestedRate: 2250,
    })
    setup({ input: { ...input, supervisorType: 'Medical Director', occupation: 'Medical Doctor' } })
    fireEvent.click(askButton())

    expect(await screen.findByText('$1,500 – $3,000/month')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Use $2,250/month' })).toBeInTheDocument()
  })

  it('shows when the suggested rate is in use, until the fee changes', async () => {
    fetchMock.mockResolvedValue(hourly)
    const { update } = setup()
    fireEvent.click(askButton())
    await screen.findByRole('button', { name: 'Use $16/hr' })

    update({ currentFee: { amount: 16, feeType: 'HOURLY' } })
    expect(screen.getByRole('button', { name: 'Using $16/hr' })).toBeDisabled()

    // Same number under the other fee type is not the suggested rate.
    update({ currentFee: { amount: 16, feeType: 'MONTHLY' } })
    expect(screen.getByRole('button', { name: 'Use $16/hr' })).toBeEnabled()

    update({ currentFee: { amount: 20, feeType: 'HOURLY' } })
    expect(screen.getByRole('button', { name: 'Use $16/hr' })).toBeEnabled()
  })

  it('drops the suggestion when the details change', async () => {
    fetchMock.mockResolvedValue(hourly)
    const { update } = setup()
    fireEvent.click(askButton())
    await screen.findByText('$12 – $20/hr')

    update({ input: { ...input, city: 'Dallas', zipcode: '75201' } })
    expect(screen.queryByText('$12 – $20/hr')).not.toBeInTheDocument()
  })

  it('shows an error and lets the user retry', async () => {
    fetchMock.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(hourly)
    setup()
    fireEvent.click(askButton())
    expect(await screen.findByText(/couldn't complete your request/i)).toBeInTheDocument()

    fireEvent.click(askButton())
    await waitFor(() => expect(screen.getByText('$12 – $20/hr')).toBeInTheDocument())
    expect(screen.queryByText(/couldn't complete your request/i)).not.toBeInTheDocument()
  })
})
