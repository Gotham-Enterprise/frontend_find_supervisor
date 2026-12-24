'use client'

import { useEffect } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'

import { RateSuggestion } from '@/components/forms/RateSuggestion'
import { FormatSelector } from '@/components/Signup/FormatSelector'
import { FormSection } from '@/components/Signup/FormSection'
import {
  type MedicalDirectorFormValues,
  supervisionFeeTypeOptions,
} from '@/components/Signup/schema'
import { supervisorFieldRules } from '@/components/Signup/supervisorFieldRules'
import { Checkbox } from '@/components/ui/checkbox'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { FormInputField } from '@/components/ui/form-input-field'
import { FormSelectField } from '@/components/ui/form-select-field'
import { Switch } from '@/components/ui/switch'
import { TagInput } from '@/components/ui/tag-input'
import { Textarea } from '@/components/ui/textarea'
import type { SelectOption } from '@/lib/api/options'
import {
  requiresWeeklyHoursAvailable,
  WEEKLY_HOURS_AVAILABLE_OPTIONS,
} from '@/lib/utils/profile-formatters'
import {
  allowedSupervisionFeeTypes,
  isMonthlyOnlySupervisorType,
} from '@/lib/utils/supervisor-type'

const supervisionFeeSelectOptions: SelectOption[] = supervisionFeeTypeOptions.map((o) => ({
  value: o.value,
  label: o.label,
}))

type SupervisorStepPracticeDetailsProps = {
  patientPopulationOptions: SelectOption[]
  availabilityOptions: SelectOption[]
  patientPopulationsLoading: boolean
  availabilityLoading: boolean
  isSubmitting: boolean
  /** MD variant: patient population applies only when a physician offering is checked. */
  isMedicalDirector?: boolean
  /** Preceptor flow — copy addresses preceptees (students) instead of supervisees. */
  isPreceptor?: boolean
}

export function SupervisorStepPracticeDetails({
  patientPopulationOptions,
  availabilityOptions,
  patientPopulationsLoading,
  availabilityLoading,
  isSubmitting,
  isMedicalDirector = false,
  isPreceptor = false,
}: SupervisorStepPracticeDetailsProps) {
  const { control, clearErrors, setValue } = useFormContext<MedicalDirectorFormValues>()
  const professionalSummaryValue = useWatch({ control, name: 'professionalSummary' }) ?? ''
  const describeYourselfValue = useWatch({ control, name: 'describeYourself' }) ?? ''
  const supervisorTypeValue = useWatch({ control, name: 'supervisorType' }) ?? ''
  const supervisionFeeTypeValue = useWatch({ control, name: 'supervisionFeeType' })
  const supervisionFeeAmountValue = useWatch({ control, name: 'supervisionFeeAmount' })
  const [
    occupationValue = '',
    specialtyValue = '',
    yearsOfExperienceValue = '',
    cityValue = '',
    stateValue = '',
    zipcodeValue = '',
  ] = useWatch({
    control,
    name: [
      'supervisorOccupationId',
      'supervisorSpecialtyId',
      'yearsOfExperience',
      'city',
      'state',
      'zipcode',
    ],
  })
  const offerSupervisingPhysician =
    useWatch({ control, name: 'offerSupervisingPhysician' }) ?? false
  const offerCollaboratingPhysician =
    useWatch({ control, name: 'offerCollaboratingPhysician' }) ?? false
  // A plain Medical Director (no clinical-supervision offering) has no patient population.
  const showPatientPopulation =
    !isMedicalDirector || offerSupervisingPhysician || offerCollaboratingPhysician

  const showWeeklyHours = !isMedicalDirector && requiresWeeklyHoursAvailable(supervisorTypeValue)

  // Medical Directors are monthly-only; every other supervisor is hourly-only.
  const monthlyFeeOnly = isMonthlyOnlySupervisorType(supervisorTypeValue)
  const allowedFeeTypes = allowedSupervisionFeeTypes(supervisorTypeValue)
  const feeTypeOptions = supervisionFeeSelectOptions.filter((o) =>
    (allowedFeeTypes as string[]).includes(o.value),
  )
  const onlyFeeType = allowedFeeTypes[0]

  useEffect(() => {
    if (supervisionFeeTypeValue !== onlyFeeType) {
      setValue('supervisionFeeType', onlyFeeType, { shouldValidate: false })
      clearErrors('supervisionFeeType')
    }
  }, [onlyFeeType, supervisionFeeTypeValue, setValue, clearErrors])

  return (
    <>
      <FormSection title="Practice Details">
        {showPatientPopulation && (
          <FormField
            control={control}
            name="patientPopulation"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Patient Population <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  {/* Keep the backend order — it groups populations (age, identity, …). */}
                  <TagInput
                    options={patientPopulationOptions}
                    value={field.value ?? []}
                    onChange={(v) => {
                      field.onChange(v)
                      clearErrors(field.name)
                    }}
                    placeholder={
                      patientPopulationsLoading ? 'Loading…' : 'Add Population (e.g. Adults)'
                    }
                    searchable
                    searchPlaceholder="Search populations…"
                    disabled={patientPopulationsLoading || isSubmitting}
                  />
                </FormControl>
                <FormDescription>
                  Select every client population you have experience working with.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={control}
            name="supervisionFormat"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Supervision Format <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <FormatSelector
                    value={field.value}
                    onChange={(v) => {
                      field.onChange(v)
                      clearErrors(field.name)
                    }}
                    disabled={isSubmitting}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name="acceptingNewSupervisees"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Accepting New Supervisees?</FormLabel>
                <FormControl>
                  <div className="flex h-10 items-center justify-between rounded-lg border border-input bg-card px-3">
                    <span className="text-sm text-muted-foreground">
                      {field.value ? 'Yes, accepting now' : 'Not accepting now'}
                    </span>
                    <Switch
                      checked={field.value}
                      disabled={isSubmitting}
                      onCheckedChange={(v) => {
                        field.onChange(v)
                        clearErrors(field.name)
                      }}
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormSelectField
            control={control}
            name="availability"
            label="Availability"
            rules={supervisorFieldRules('availability')}
            options={availabilityOptions}
            placeholder="Select Availability"
            loading={availabilityLoading}
            required
            itemToStringLabel={(val) =>
              availabilityOptions.find((o) => o.value === val)?.label ?? String(val ?? '')
            }
            isSubmitting={isSubmitting}
          />
          {showWeeklyHours && (
            <FormSelectField
              control={control}
              name="weeklyHoursAvailable"
              label="Hours Available Weekly"
              rules={supervisorFieldRules('weeklyHoursAvailable')}
              options={WEEKLY_HOURS_AVAILABLE_OPTIONS}
              placeholder="Select Hours"
              required
              itemToStringLabel={(val) =>
                WEEKLY_HOURS_AVAILABLE_OPTIONS.find((o) => o.value === val)?.label ??
                String(val ?? '')
              }
              isSubmitting={isSubmitting}
            />
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormSelectField
            control={control}
            name="supervisionFeeType"
            label="Fee Type"
            rules={supervisorFieldRules('supervisionFeeType')}
            options={feeTypeOptions}
            placeholder={monthlyFeeOnly ? 'Monthly' : 'Hourly'}
            isSubmitting={isSubmitting}
            required
          />
          <FormInputField
            control={control}
            name="supervisionFeeAmount"
            label="Fee Amount"
            type="number"
            min={1}
            placeholder="Enter Fee Amount"
            startAdornment="$"
            numberValue
            clearErrorsOnChange
            isSubmitting={isSubmitting}
            required
          />
        </div>
        <RateSuggestion
          input={{
            supervisorType: supervisorTypeValue,
            occupation: occupationValue,
            specialty: specialtyValue,
            yearsOfExperience: yearsOfExperienceValue,
            city: cityValue,
            state: stateValue,
            zipcode: zipcodeValue,
          }}
          currentFee={{ amount: supervisionFeeAmountValue, feeType: supervisionFeeTypeValue }}
          disabled={isSubmitting}
          onApply={({ suggestedRate, feeType }) => {
            setValue('supervisionFeeType', feeType, { shouldDirty: true })
            setValue('supervisionFeeAmount', suggestedRate, { shouldDirty: true })
            clearErrors(['supervisionFeeType', 'supervisionFeeAmount'])
          }}
        />

        <FormField
          control={control}
          name="professionalSummary"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Professional Summary <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Textarea
                  rows={4}
                  placeholder="Enter Your Professional Summary"
                  maxLength={500}
                  disabled={isSubmitting}
                  {...field}
                  onChange={(e) => {
                    field.onChange(e)
                    clearErrors(field.name)
                  }}
                />
              </FormControl>
              <div className="flex justify-end">
                <span className="text-xs text-muted-foreground">
                  {professionalSummaryValue.length} / 500 characters
                </span>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name="describeYourself"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Describe Yourself <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Textarea
                  rows={4}
                  placeholder="Please Describe Yourself..."
                  maxLength={500}
                  disabled={isSubmitting}
                  {...field}
                  onChange={(e) => {
                    field.onChange(e)
                    clearErrors(field.name)
                  }}
                />
              </FormControl>
              <div className="flex justify-end">
                <span className="text-xs text-muted-foreground">
                  {describeYourselfValue.length} / 500 characters
                </span>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
      </FormSection>

      <div className="space-y-4 border-t border-border pt-6">
        <FormField
          control={control}
          name="agreedToPost"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-start gap-3">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    disabled={isSubmitting}
                    onCheckedChange={(v) => {
                      field.onChange(v)
                      clearErrors(field.name)
                    }}
                    className="mt-0.5 shrink-0"
                  />
                </FormControl>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  I agree to post my profile on{' '}
                  <span className="font-semibold text-primary">Gotham Enterprises Ltd</span> and
                  agree to be contacted by{' '}
                  {isMedicalDirector
                    ? 'prospective supervisees and individuals seeking a medical director'
                    : isPreceptor
                      ? 'a prospective preceptee'
                      : 'a prospective supervisee'}{' '}
                  via email, messages on{' '}
                  <span className="font-semibold text-primary">Gotham Enterprises Ltd</span>, SMS
                  text, and phone.
                </p>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name="agreedToTerms"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-start gap-3">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    disabled={isSubmitting}
                    onCheckedChange={(v) => {
                      field.onChange(v)
                      clearErrors(field.name)
                    }}
                    className="mt-0.5 shrink-0"
                  />
                </FormControl>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  I agree to the{' '}
                  <a
                    href="/terms-of-service"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-primary hover:underline"
                  >
                    Terms of Service
                  </a>{' '}
                  of <span className="font-semibold text-primary">Gotham Enterprises Ltd</span>.
                </p>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </>
  )
}
