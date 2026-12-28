import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { AxiosError, type AxiosResponse } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ResetPasswordPage } from '@/components/ResetPasswordForm'

const mocks = vi.hoisted(() => ({
  params: {} as { token?: string },
  push: vi.fn(),
  resetPassword: vi.fn(),
  getResetLinkStatus: vi.fn(),
  resendResetLink: vi.fn(),
  showSuccess: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useParams: () => mocks.params,
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/lib/api/recovery', () => ({
  resetPassword: mocks.resetPassword,
  getResetLinkStatus: mocks.getResetLinkStatus,
  resendResetLink: mocks.resendResetLink,
}))
vi.mock('@/lib/contexts/UserSnackbarContext', () => ({
  useUserSnackbar: () => ({ showSuccess: mocks.showSuccess }),
}))
vi.mock('@/components/Layout/public-header', () => ({ PublicHeader: () => null }))
vi.mock('@/components/Layout/auth-page-footer', () => ({ AuthPageFooter: () => null }))

function apiError(status: number, error: string) {
  return new AxiosError(error, undefined, undefined, undefined, {
    status,
    data: { success: false, error },
  } as AxiosResponse)
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ResetPasswordPage />
    </QueryClientProvider>,
  )
}

async function submitNewPassword(password = 'NewPass1!') {
  const submit = await screen.findByRole('button', { name: 'Update password' })
  for (const name of ['newPassword', 'confirmPassword']) {
    const input = document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
    fireEvent.change(input, { target: { value: password } })
  }
  fireEvent.click(submit)
}

const requestLink = () => screen.queryByRole('link', { name: 'Request a new reset link' })
const emailMeButton = () => screen.queryByRole('button', { name: 'Email me a new link' })

describe('ResetPasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.params = { token: 'abc' }
    mocks.getResetLinkStatus.mockResolvedValue({ valid: true, canResend: true })
  })
  afterEach(cleanup)

  it('offers a new link when the backend rejects the token on submit', async () => {
    mocks.resetPassword.mockRejectedValue(
      apiError(401, 'Password reset token in invalid or has been expired'),
    )
    mocks.resendResetLink.mockResolvedValue(undefined)
    renderPage()

    await submitNewPassword()

    expect((await screen.findByRole('alert')).textContent).toContain('has expired')
    expect(screen.queryByRole('button', { name: 'Update password' })).toBeNull()

    fireEvent.click(emailMeButton()!)

    expect((await screen.findByRole('status')).textContent).toContain(
      'emailed you a new reset link',
    )
    expect(mocks.resendResetLink).toHaveBeenCalledWith('abc')
  })

  it('keeps the form open for other errors', async () => {
    mocks.resetPassword.mockRejectedValue(apiError(400, 'Please enter a valid password'))
    renderPage()

    await submitNewPassword()

    expect((await screen.findByRole('alert')).textContent).toBe('Please enter a valid password')
    expect(requestLink()).toBeNull()
    expect(emailMeButton()).toBeNull()
    expect(screen.getByRole('button', { name: 'Update password' })).toBeTruthy()
  })

  it('offers a new link right away when the URL has no token', () => {
    mocks.params = {}
    renderPage()
    expect(requestLink()?.getAttribute('href')).toBe('/forgot-password')
    expect(mocks.getResetLinkStatus).not.toHaveBeenCalled()
  })

  it('goes to sign in after a successful reset', async () => {
    mocks.resetPassword.mockResolvedValue(undefined)
    renderPage()

    await submitNewPassword()

    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/login'))
    expect(requestLink()).toBeNull()
  })

  it('says the link expired before showing the form, with one-click resend', async () => {
    mocks.getResetLinkStatus.mockResolvedValue({ valid: false, canResend: true })
    renderPage()

    expect((await screen.findByRole('alert')).textContent).toContain('has expired')
    expect(emailMeButton()).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Update password' })).toBeNull()
    expect(mocks.getResetLinkStatus).toHaveBeenCalledWith('abc')
  })

  it('sends to Forgot password when the link was used or replaced', async () => {
    mocks.getResetLinkStatus.mockResolvedValue({ valid: false, canResend: false })
    renderPage()

    expect((await screen.findByRole('alert')).textContent).toContain('invalid or has expired')
    expect(requestLink()?.getAttribute('href')).toBe('/forgot-password')
    expect(emailMeButton()).toBeNull()
  })

  it('falls back to Forgot password when the resend is refused as no longer usable', async () => {
    mocks.getResetLinkStatus.mockResolvedValue({ valid: false, canResend: true })
    mocks.resendResetLink.mockRejectedValue(apiError(404, 'This reset link can no longer be used'))
    renderPage()

    fireEvent.click((await screen.findByRole('button', { name: 'Email me a new link' }))!)

    await vi.waitFor(() => expect(requestLink()?.getAttribute('href')).toBe('/forgot-password'))
    expect(emailMeButton()).toBeNull()
  })

  it('keeps the resend button for errors it can retry', async () => {
    mocks.getResetLinkStatus.mockResolvedValue({ valid: false, canResend: true })
    mocks.resendResetLink.mockRejectedValue(
      apiError(429, 'Too many password reset requests. Please try again later.'),
    )
    renderPage()

    fireEvent.click((await screen.findByRole('button', { name: 'Email me a new link' }))!)

    expect(await screen.findByText(/Too many password reset requests/)).toBeTruthy()
    expect(emailMeButton()).not.toBeNull()
    expect(requestLink()).toBeNull()
  })

  it('still shows the form when the link check itself fails', async () => {
    mocks.getResetLinkStatus.mockRejectedValue(new Error('Network Error'))
    renderPage()

    expect(await screen.findByRole('button', { name: 'Update password' })).toBeTruthy()
  })

  it('enforces the backend password rules before submitting', async () => {
    renderPage()

    await submitNewPassword('password1')

    expect(await screen.findByText('Must contain at least one uppercase letter')).toBeTruthy()
    expect(mocks.resetPassword).not.toHaveBeenCalled()
  })
})
