'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo } from 'react'
import { type Resolver, useForm } from 'react-hook-form'

import { SupervisorProfileEditFields } from '@/components/profile-edit/SupervisorProfileEditFields'
import { Button } from '@/components/ui/button'
import { DialogContent, DialogRoot, DialogTitle } from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import { getSupervisorRoleProfileCopy } from '@/lib/constants/supervision-plan-features'
import { useUser } from '@/lib/contexts/UserContext'
import { useUserSnackbar } from '@/lib/contexts/UserSnackbarContext'
import {
  createEditSupervisorProfileSchema,
  type EditSupervisorProfileFormValues,
  getDefaultSupervisorProfileFormValues,
  supervisorProfileFormValuesToPayload,
} from '@/lib/forms/supervisor-profile-edit'
import { useUpdateSupervisorProfile } from '@/lib/hooks/useUpdateSupervisorProfile'
import { parseApiError } from '@/lib/utils/error-parser'
import type { SupervisorProfileData } from '@/types/supervisor-profile'

interface EditSupervisorProfileModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  profile: SupervisorProfileData
}

export function EditSupervisorProfileModal({
  open,
  onOpenChange,
  profile,
}: EditSupervisorProfileModalProps) {
  const { user } = useUser()
  const { showError, showSuccess } = useUserSnackbar()
  const userId = user?.id ?? ''

  const mutation = useUpdateSupervisorProfile(userId)
  const locationSyncEpoch = useMemo(
    () =>
      [
        open ? '1' : '0',
        profile.user.state ?? '',
        profile.user.city ?? '',
        profile.user.zipcode ?? '',
      ].join('|'),
    [open, profile.user.state, profile.user.city, profile.user.zipcode],
  )

  const editSchema = useMemo(() => createEditSupervisorProfileSchema(profile), [profile])

  const form = useForm<EditSupervisorProfileFormValues>({
    mode: 'onChange',
    reValidateMode: 'onChange',
    resolver: zodResolver(editSchema) as Resolver<EditSupervisorProfileFormValues>,
    defaultValues: getDefaultSupervisorProfileFormValues(profile),
  })

  useEffect(() => {
    if (open) {
      mutation.reset()
      form.reset(getDefaultSupervisorProfileFormValues(profile))
      queueMicrotask(() => void form.trigger())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, profile.updatedAt])

  async function onSubmit(values: EditSupervisorProfileFormValues) {
    try {
      await mutation.mutateAsync(supervisorProfileFormValuesToPayload(values))
      showSuccess('Profile updated successfully.')
      onOpenChange(false)
    } catch (err: unknown) {
      showError(parseApiError(err))
    }
  }

  const isSubmitting = form.formState.isSubmitting || mutation.isPending
  const { isValid, submitCount } = form.formState

  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-2xl max-h-[90vh]"
        header={
          <DialogTitle>
            {getSupervisorRoleProfileCopy(profile.supervisorType).editTitle}
          </DialogTitle>
        }
      >
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <SupervisorProfileEditFields
              form={form}
              profile={profile}
              isSubmitting={isSubmitting}
              locationSyncEpoch={locationSyncEpoch}
            />

            <div className="border-t pt-4">
              <div className="flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
                {/* Save stays enabled while invalid: submitting jumps to (focuses)
                    the first highlighted field via react-hook-form's
                    shouldFocusError — migrated supervisors must confirm per-state
                    license details, and a silently disabled button reads as a
                    broken page. */}
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Saving…' : 'Save Changes'}
                </Button>
              </div>
              {submitCount > 0 && !isValid && (
                <p className="mt-2 text-sm text-destructive">
                  Some required fields are missing. Please review the highlighted fields above.
                </p>
              )}
            </div>
          </form>
        </Form>
      </DialogContent>
    </DialogRoot>
  )
}
