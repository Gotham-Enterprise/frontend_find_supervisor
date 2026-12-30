import { normalizeUSPhoneNumber } from '@/lib/utils/phone'
import type { ApiResponse } from '@/types'

import { apiClient } from './client'

export interface ForgotEmailPayload {
  /** Account phone number (same as on signup). */
  phone: string
  /** Current account password (used only to verify identity). */
  password: string
  /** Inbox where we send a message containing your login email address. */
  recoveryEmail: string
}

export interface ForgotPasswordPayload {
  email: string
}

/**
 * After verifying phone + password, sends the account login email to `recoveryEmail`.
 */
export async function forgotEmail(payload: ForgotEmailPayload): Promise<void> {
  const phoneNumber = normalizeUSPhoneNumber(payload.phone) ?? payload.phone.trim()
  await apiClient.post('/supervision/forgot-email', {
    phoneNumber,
    password: payload.password,
    recoveryEmail: payload.recoveryEmail.trim(),
  })
}

/**
 * Initiate a password reset by providing the account email address.
 * TODO: replace endpoint path once the backend route is defined.
 */
export async function forgotPassword(payload: ForgotPasswordPayload): Promise<void> {
  await apiClient.post('/supervision/forgot-password', payload)
}

export interface ResetPasswordPayload {
  token: string
  newPassword: string
  confirmPassword: string
}

/**
 * Completes supervision password reset (token from email path `/reset-password/:token`).
 * Backend: `PUT /api/supervision/reset-password/:resetToken` with `password` + `confirmPassword`.
 */
export async function resetPassword(payload: ResetPasswordPayload): Promise<void> {
  const { token, newPassword, confirmPassword } = payload
  await apiClient.put(`/supervision/reset-password/${encodeURIComponent(token)}`, {
    password: newPassword,
    confirmPassword,
  })
}

export interface ResetLinkStatus {
  /** The link can still set a new password. */
  valid: boolean
  /** The link is the latest one on file, so it can email a replacement once expired. */
  canResend: boolean
}

/** Backend: `GET /api/supervision/reset-password/:resetToken`. */
export async function getResetLinkStatus(token: string): Promise<ResetLinkStatus> {
  const { data } = await apiClient.get<ApiResponse<ResetLinkStatus>>(
    `/supervision/reset-password/${encodeURIComponent(token)}`,
  )
  return data.data
}

/**
 * Emails a new reset link to the address on file in place of an expired one.
 * Backend: `POST /api/supervision/reset-password/:resetToken/resend` (404 once the link was used or replaced).
 */
export async function resendResetLink(token: string): Promise<void> {
  await apiClient.post(`/supervision/reset-password/${encodeURIComponent(token)}/resend`)
}
