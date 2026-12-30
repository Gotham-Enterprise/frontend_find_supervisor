'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Loader2, Lock } from 'lucide-react'
import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { AuthPageFooter } from '@/components/Layout/auth-page-footer'
import { PublicHeader } from '@/components/Layout/public-header'
import { Button, buttonVariants } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { FormInputField } from '@/components/ui/form-input-field'
import { getResetLinkStatus, resendResetLink, resetPassword } from '@/lib/api/recovery'
import { useUserSnackbar } from '@/lib/contexts/UserSnackbarContext'
import { NEW_PASSWORD_HINT } from '@/lib/forms/change-password'
import { cn } from '@/lib/utils'
import { parseApiError } from '@/lib/utils/error-parser'

import {
  isExpiredResetLinkError,
  isResendUnavailableError,
  resetPasswordFormDefaultValues,
  type ResetPasswordFormValues,
  resetPasswordSchema,
} from './helpers'

const alertClass =
  'rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive'

export function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen flex-col bg-hero-bg">
      <PublicHeader />

      <main className="flex flex-1 flex-col items-center px-4 py-10 sm:px-6 sm:py-14">
        <div className="w-full max-w-[440px]">
          <div className="mb-8 flex flex-col items-center text-center sm:mb-10">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Find A Supervisor
            </h1>
            <p className="mt-2 max-w-md text-sm text-muted-foreground sm:text-base">
              Match with the right supervisor for your journey.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <div className="mb-6 space-y-1 text-center sm:mb-8 sm:text-left">
              <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                Set New Password
              </h2>
              <p className="text-sm text-muted-foreground">
                Choose a new password for your account.
              </p>
            </div>
            <ResetPasswordForm />
          </div>
        </div>
      </main>

      <AuthPageFooter />
    </div>
  )
}

/**
 * Shown for a missing, expired, used or replaced link. While the link is still
 * the latest one on file, one click emails a new link to the address on file;
 * otherwise the user starts over from Forgot password.
 */
function ExpiredResetLink({ token, canResend }: { token: string; canResend: boolean }) {
  const [resendable, setResendable] = useState(canResend)
  const resend = useMutation({
    mutationFn: () => resendResetLink(token),
    onError: (error) => {
      if (isResendUnavailableError(error)) setResendable(false)
    },
  })

  if (resend.isSuccess) {
    return (
      <div className="space-y-5">
        <div
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2.5 text-sm text-foreground"
        >
          We&apos;ve emailed you a new reset link. It expires in 1 hour. If you don&apos;t see it,
          check your spam folder.
        </div>
        <Link
          href="/login"
          className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'w-full')}
        >
          Back to sign in
        </Link>
      </div>
    )
  }

  if (!resendable) {
    return (
      <div className="space-y-5">
        <div role="alert" className={alertClass}>
          This password reset link is invalid or has expired. Please request a new one.
        </div>
        <Link href="/forgot-password" className={cn(buttonVariants({ size: 'lg' }), 'w-full')}>
          Request a new reset link
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div role="alert" className={alertClass}>
        This password reset link has expired. We can email you a new one.
      </div>
      {resend.isError && (
        <p aria-live="polite" className="text-sm text-destructive">
          {parseApiError(resend.error)}
        </p>
      )}
      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={resend.isPending}
        onClick={() => resend.mutate()}
      >
        {resend.isPending ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Sending…
          </>
        ) : (
          'Email me a new link'
        )}
      </Button>
    </div>
  )
}

function ResetPasswordForm() {
  const router = useRouter()
  const params = useParams<{ token?: string }>()
  const searchParams = useSearchParams()
  const { showSuccess } = useUserSnackbar()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [linkExpired, setLinkExpired] = useState(false)

  const tokenFromPath = typeof params.token === 'string' ? params.token : ''
  const tokenFromQuery = searchParams.get('token') ?? ''
  const token = tokenFromPath || tokenFromQuery

  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: resetPasswordFormDefaultValues,
  })

  // Check the link before the user types a new password into a form that can't work.
  const linkStatus = useQuery({
    queryKey: ['reset-link-status', token],
    queryFn: () => getResetLinkStatus(token),
    enabled: Boolean(token),
    retry: false,
  })

  if (!token) return <ExpiredResetLink token="" canResend={false} />
  // Expired while the page was open: still the latest link, so it can ask for a new one.
  if (linkExpired) return <ExpiredResetLink token={token} canResend />
  if (linkStatus.isPending) {
    return (
      <div
        role="status"
        className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Checking your link…
      </div>
    )
  }
  // If the check itself failed, show the form anyway: submitting catches a bad link too.
  if (linkStatus.data && !linkStatus.data.valid) {
    return <ExpiredResetLink token={token} canResend={linkStatus.data.canResend} />
  }

  async function onSubmit(values: ResetPasswordFormValues) {
    setApiError(null)
    setIsSubmitting(true)
    try {
      await resetPassword({
        token,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      })
      showSuccess('Your password has been updated. You can now sign in.')
      router.push('/login')
    } catch (err) {
      if (isExpiredResetLinkError(err)) {
        setLinkExpired(true)
        return
      }
      setApiError(parseApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {apiError && (
          <div role="alert" className={alertClass}>
            {apiError}
          </div>
        )}

        <FormInputField
          control={form.control}
          name="newPassword"
          label="New password"
          required
          placeholder="••••••••"
          description={NEW_PASSWORD_HINT}
          passwordToggle
          autoComplete="new-password"
          isSubmitting={isSubmitting}
          startAdornment={<Lock className="size-4 text-muted-foreground" aria-hidden />}
        />

        <FormInputField
          control={form.control}
          name="confirmPassword"
          label="Confirm password"
          required
          placeholder="••••••••"
          passwordToggle
          autoComplete="new-password"
          isSubmitting={isSubmitting}
          startAdornment={<Lock className="size-4 text-muted-foreground" aria-hidden />}
        />

        <Button type="submit" className="h-11 w-full text-base" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Updating…
            </>
          ) : (
            'Update password'
          )}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          Remember your password?{' '}
          <Link
            href="/login"
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </form>
    </Form>
  )
}
