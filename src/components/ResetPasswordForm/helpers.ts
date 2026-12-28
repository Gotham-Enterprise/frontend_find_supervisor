import axios from 'axios'
import { z } from 'zod'

import { newPasswordSchema } from '@/lib/forms/change-password'

export const resetPasswordSchema = z
  .object({
    newPassword: newPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>

export const resetPasswordFormDefaultValues: ResetPasswordFormValues = {
  newPassword: '',
  confirmPassword: '',
}

/**
 * The reset endpoint is public, so a 401 only means the token was rejected:
 * expired, already used, or replaced by a newer link.
 */
export function isExpiredResetLinkError(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 401
}

/** The link was used or replaced by a newer one, so it can't email a replacement. */
export function isResendUnavailableError(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 404
}
