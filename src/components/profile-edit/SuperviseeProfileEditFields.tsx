'use client'

import { useEffect, useMemo, useRef } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { useWatch } from 'react-hook-form'

import { IdentityPreferenceFields } from '@/components/forms/IdentityPreferenceFields'
import { ProfilePhotoField } from '@/components/profile-photo/ProfilePhotoField'
import { PrecepteeProgramFields } from '@/components/Signup/SuperviseeSignupForm/PrecepteeProgramFields'
import { Checkbox } from '@/components/ui/checkbox'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { FormInputField } from '@/components/ui/form-input-field'
import { FormSelectField } from '@/components/ui/form-select-field'
import { PhoneInput } from '@/components/ui/PhoneInput'
import { TagInput } from '@/components/ui/tag-input'
import { Textarea } from '@/components/ui/textarea'
import type { SelectOption } from '@/lib/api/options'
import {
  type EditSuperviseeProfileFormValues,
  isPrecepteeProfileNeed,
  SUPERVISEE_CREDENTIAL_TITLE_LABEL,
  SUPERVISEE_CREDENTIAL_TITLE_PLACEHOLDER,
  SUPERVISEE_PROFILE_BUDGET_TYPE_OPTIONS,
  SUPERVISEE_PROFILE_FORMAT_OPTIONS,
} from '@/lib/forms/supervisee-profile-edit'
import {
  useCitiesOptions,
  useSpecialtiesByOccupation,
  useStateNameOptions,
  useStatesOptions,
  useSuperviseeFormOptions,
  useSupervisorTypesData,
} from '@/lib/hooks'
import {
  requiresSupervisionHoursNeeded,
  SUPERVISION_HOURS_NEEDED_OPTIONS,
} from '@/lib/utils/profile-formatters'
import {
  filterPrecepteeOccupationOptions,
  filterSuperviseeOccupationOptions,
  filterSupervisorOccupationsForSupervisee,
  getEligiblePreceptorOccupations,
  getEligibleSupervisorTypes,
  groupSuperviseeOccupationOptions,
  hasCompletedEligibilityFields,
  isMedicalDirectorType,
  isOccupationPairingAllowed,
  NO_ELIGIBLE_SUPERVISION_TYPES_PLACEHOLDER,
  reconcileSelectedSupervisorType,
  SUPERVISION_TYPE_LOCKED_PLACEHOLDER,
  supervisionTypeDisplayLabel,
} from '@/lib/utils/supervisee-eligibility'
import type { SuperviseeProfileData } from '@/types/supervisee-profile'

export interface SuperviseeProfileEditFieldsProps {
  form: UseFormReturn<EditSuperviseeProfileFormValues>
  profile: SuperviseeProfileData
  isSubmitting: boolean
  /** Changes when the parent syncs the form (e.g. `form.reset`) so city is not cleared on full-form sync. */
  locationSyncEpoch?: string | number
}

export function SuperviseeProfileEditFields({
  form,
  profile,
  isSubmitting,
  locationSyncEpoch = '',
}: SuperviseeProfileEditFieldsProps) {
  const {
    data: stateOptions = [],
    isLoading: statesLoading,
    isError: statesError,
  } = useStatesOptions()
  const stateWatch = useWatch({ control: form.control, name: 'state' }) ?? ''
  const stateForCities = stateWatch.trim()
  const {
    data: cityOptions = [],
    isLoading: citiesLoading,
    isError: citiesError,
  } = useCitiesOptions(stateForCities)

  const prevStateForCityReset = useRef<string | undefined>(undefined)
  const isInitialStateForCity = useRef(true)

  useEffect(() => {
    const current = (form.getValues('state') ?? '').trim()
    prevStateForCityReset.current = current
    isInitialStateForCity.current = true
  }, [locationSyncEpoch, form])

  useEffect(() => {
    const current = stateWatch.trim()
    if (isInitialStateForCity.current) {
      isInitialStateForCity.current = false
      prevStateForCityReset.current = current
      return
    }
    if (prevStateForCityReset.current !== current) {
      form.setValue('city', '')
    }
    prevStateForCityReset.current = current
  }, [stateWatch, form])

  const { availability, howSoon, occupations } = useSuperviseeFormOptions()
  const availabilityOptions = availability.data ?? []
  const howSoonOptions = howSoon.data ?? []
  // Memoized — a dependency of the occupationName/eligibility memos below
  const occupationOptions = useMemo(() => occupations.data ?? [], [occupations.data])

  const { data: supervisorTypesData = [], isLoading: supervisorTypesLoading } =
    useSupervisorTypesData()

  const selectedOccupationId = useWatch({ control: form.control, name: 'occupationId' }) ?? ''
  const typeOfSupervisorNeeded =
    useWatch({ control: form.control, name: 'typeOfSupervisorNeeded' }) ?? ''
  const needsMedicalDirector =
    useWatch({ control: form.control, name: 'needsMedicalDirector' }) ?? false
  const superviseeOccupation =
    useWatch({ control: form.control, name: 'superviseeOccupation' }) ?? ''
  const howSoonLooking = useWatch({ control: form.control, name: 'howSoonLooking' })
  const budgetRangeType = useWatch({ control: form.control, name: 'budgetRangeType' })
  const mdPreferredOccupation =
    useWatch({ control: form.control, name: 'mdPreferredOccupation' }) ?? ''
  const mdHowSoonLooking = useWatch({ control: form.control, name: 'mdHowSoonLooking' })
  // MD-only profile: the supervision-only preference fields are hidden and skipped.
  const isMdOnly = needsMedicalDirector && !typeOfSupervisorNeeded
  // Preceptee (student) profile: the Preceptor need is fixed, the credential
  // fields give way to the program details, and the preferred preceptor
  // profession is limited by the student → preceptor matrix.
  const isPreceptee = isPrecepteeProfileNeed(typeOfSupervisorNeeded)
  useEffect(() => {
    if (isPreceptee && budgetRangeType && budgetRangeType !== 'HOURLY') {
      form.setValue('budgetRangeType', 'HOURLY', { shouldValidate: false })
    }
  }, [isPreceptee, budgetRangeType, form])
  const showSupervisionHours = requiresSupervisionHoursNeeded(typeOfSupervisorNeeded)
  const { data: specialtyOptions = [] } = useSpecialtiesByOccupation(selectedOccupationId)
  // Full state names ("Alabama") for the credential's state; value stays the abbreviation
  const { data: licensureStateOptions = [] } = useStateNameOptions()

  // Same eligibility filtering as signup — the dropdown offers only the supervision
  // types this supervisee qualifies for; Medical Director is a checkbox instead.
  const occupationName = useMemo(
    () => occupationOptions.find((o) => o.value === selectedOccupationId)?.label ?? '',
    [occupationOptions, selectedOccupationId],
  )

  // Only supervisee-eligible occupations can be picked; a legacy occupation saved
  // before this rule is kept in the list so the stored value still renders.
  // (`occupationName` above intentionally reads the full list for eligibility.)
  const superviseeOccupationOptions = useMemo(
    () =>
      isPreceptee
        ? filterPrecepteeOccupationOptions(
            occupationOptions,
            (o) => o.value === selectedOccupationId,
          )
        : filterSuperviseeOccupationOptions(
            occupationOptions,
            (o) => o.value === selectedOccupationId,
          ),
    [isPreceptee, occupationOptions, selectedOccupationId],
  )
  // Medical (NP/PA) on top, Mental Health below; a kept legacy occupation lands in "Other".
  const superviseeOccupationGroups = useMemo(
    () => groupSuperviseeOccupationOptions(superviseeOccupationOptions),
    [superviseeOccupationOptions],
  )
  const eligibilityComplete = hasCompletedEligibilityFields(occupationName)

  // Medical Director hierarchy — feeds the optional MD preference selects.
  const medicalDirectorType = useMemo(
    () => supervisorTypesData.find((t) => isMedicalDirectorType(t)),
    [supervisorTypesData],
  )
  const mdOccupationOptions = useMemo<SelectOption[]>(
    () => medicalDirectorType?.occupations.map((o) => ({ label: o.name, value: o.name })) ?? [],
    [medicalDirectorType],
  )
  const mdSpecialtyOptions = useMemo<SelectOption[]>(() => {
    if (!mdPreferredOccupation) return []
    const selectedOccupation = medicalDirectorType?.occupations.find(
      (o) => o.name === mdPreferredOccupation,
    )
    return selectedOccupation?.specialties.map((sp) => ({ label: sp.name, value: sp.name })) ?? []
  }, [medicalDirectorType, mdPreferredOccupation])

  const supervisorTypeOptions = useMemo<SelectOption[]>(
    () =>
      getEligibleSupervisorTypes(supervisorTypesData, occupationName).map((t) => ({
        label: supervisionTypeDisplayLabel(t.name),
        value: t.name,
      })),
    [supervisorTypesData, occupationName],
  )

  // Hidden supervision-only fields must not keep stale errors once the profile
  // becomes MD-only.
  useEffect(() => {
    if (isMdOnly) {
      form.clearErrors([
        'superviseeOccupation',
        'superviseeSpecialty',
        'howSoonLooking',
        'lookingDate',
        'budgetRangeType',
        'budgetRangeStart',
        'budgetRangeEnd',
      ])
    }
  }, [isMdOnly, form])

  // Clear a selected supervision type that became ineligible after the occupation
  // changed. Skipped until the occupation options resolve — the stored selection
  // must not be wiped just because the occupation name isn't known yet.
  useEffect(() => {
    if (!eligibilityComplete || isPreceptee) return
    const reconciled = reconcileSelectedSupervisorType(
      typeOfSupervisorNeeded,
      supervisorTypesData,
      occupationName,
    )
    if (reconciled !== typeOfSupervisorNeeded) {
      form.setValue('typeOfSupervisorNeeded', reconciled)
      form.setValue('superviseeOccupation', '')
      form.setValue('superviseeSpecialty', '')
      form.clearErrors(['typeOfSupervisorNeeded', 'superviseeOccupation', 'superviseeSpecialty'])
    }
  }, [
    typeOfSupervisorNeeded,
    supervisorTypesData,
    occupationName,
    eligibilityComplete,
    isPreceptee,
    form,
  ])

  const noEligibleTypes =
    !supervisorTypesLoading && eligibilityComplete && supervisorTypeOptions.length === 0

  const supervisionOccupationOptions = useMemo<SelectOption[]>(() => {
    if (!typeOfSupervisorNeeded) return []
    const selectedType = supervisorTypesData.find((t) => t.name === typeOfSupervisorNeeded)
    if (!selectedType) return []
    // Occupation pairing: a BCaBA / RBT may only request a BCBA (and nobody
    // else may), a psychology supervisee only a Psychologist.
    const all = filterSupervisorOccupationsForSupervisee(
      selectedType,
      selectedType.occupations,
      occupationName,
    ).map((o) => ({ label: o.name, value: o.name }))
    if (!isPreceptee) return all
    const allowed = new Set(
      getEligiblePreceptorOccupations(occupationName).map((name) => name.toLowerCase()),
    )
    return all.filter((o) => allowed.has(o.label.toLowerCase()))
  }, [typeOfSupervisorNeeded, supervisorTypesData, isPreceptee, occupationName])

  // A desired supervisor occupation the (changed) occupation may no longer
  // request under the occupation pairing — e.g. BCBA after switching away from
  // BCaBA / RBT, or LCSW for a Psychologist Intern — is cleared. Other stored values are left alone.
  useEffect(() => {
    if (!eligibilityComplete || isPreceptee || !superviseeOccupation) return
    const allowed = isOccupationPairingAllowed({
      supervisorType: typeOfSupervisorNeeded,
      supervisorOccupation: superviseeOccupation,
      superviseeOccupation: occupationName,
    })
    if (!allowed) {
      form.setValue('superviseeOccupation', '')
      form.setValue('superviseeSpecialty', '')
      form.clearErrors(['superviseeOccupation', 'superviseeSpecialty'])
    }
  }, [
    eligibilityComplete,
    isPreceptee,
    superviseeOccupation,
    typeOfSupervisorNeeded,
    occupationName,
    form,
  ])

  const supervisionSpecialtyOptions = useMemo<SelectOption[]>(() => {
    if (!typeOfSupervisorNeeded || !superviseeOccupation) return []
    const selectedType = supervisorTypesData.find((t) => t.name === typeOfSupervisorNeeded)
    const selectedOccupation = selectedType?.occupations.find(
      (o) => o.name === superviseeOccupation,
    )
    return selectedOccupation?.specialties.map((s) => ({ label: s.name, value: s.name })) ?? []
  }, [typeOfSupervisorNeeded, superviseeOccupation, supervisorTypesData])

  // MD preference/timing grids are shared between the two layouts: inline in
  // the Medical Director Needs section for supervision users, and hoisted into
  // the Medical Director Preferences section for MD-only profiles (mirrors the
  // dedicated signup's field order).
  const mdPreferredFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormSelectField
        control={form.control}
        name="mdPreferredOccupation"
        label="Preferred Occupation (Optional)"
        options={mdOccupationOptions}
        placeholder={
          mdOccupationOptions.length === 0 && !supervisorTypesLoading
            ? 'No Occupations Available'
            : 'Select Preferred Occupation'
        }
        loading={supervisorTypesLoading}
        isSubmitting={isSubmitting}
        onValueChange={() => {
          form.setValue('mdPreferredSpecialty', '')
          form.clearErrors('mdPreferredSpecialty')
        }}
      />
      <FormSelectField
        control={form.control}
        name="mdPreferredSpecialty"
        label="Preferred Specialty (Optional)"
        options={mdSpecialtyOptions}
        sortOptions
        placeholder={
          !mdPreferredOccupation
            ? 'Select a Preferred Occupation First'
            : mdSpecialtyOptions.length === 0
              ? 'No Specialties Available'
              : 'Select Specialty'
        }
        loading={supervisorTypesLoading}
        isSubmitting={isSubmitting || !mdPreferredOccupation}
        selectKey={`md-${mdPreferredOccupation}`}
      />
    </div>
  )

  const mdTimingFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormSelectField
        control={form.control}
        name="mdHowSoonLooking"
        label="How Soon Needed?"
        options={howSoonOptions}
        placeholder="Select Timeline"
        isSubmitting={isSubmitting}
        required
      />
      {mdHowSoonLooking === 'CUSTOM_DATE' && (
        <FormInputField
          control={form.control}
          name="mdLookingDate"
          label="Looking Date"
          type="date"
          isSubmitting={isSubmitting}
          required
        />
      )}
      <FormInputField
        control={form.control}
        name="mdMonthlyBudget"
        label="Monthly Budget for Medical Director ($)"
        type="number"
        numberValue
        min={1}
        placeholder="1500"
        isSubmitting={isSubmitting}
        required
      />
    </div>
  )

  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        <FormField
          control={form.control}
          name="uploadProfilePhoto"
          render={({ field }) => (
            <FormItem className="flex w-full flex-col items-center gap-1">
              <FormLabel>Profile Photo</FormLabel>
              <FormControl>
                <ProfilePhotoField
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  existingPhotoUrl={profile.user.profilePhotoUrl}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Personal Information
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormInputField
            control={form.control}
            name="fullName"
            label="Full Name"
            required
            placeholder="Enter Full Name"
            isSubmitting={isSubmitting}
          />
          <FormField
            control={form.control}
            name="contactNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Contact Number <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <PhoneInput
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    disabled={isSubmitting}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        {/* Optional pronouns / gender identity / languages, each with its own
            public-visibility checkbox (same block as signup). */}
        <IdentityPreferenceFields control={form.control} isSubmitting={isSubmitting} />
        <div className="grid gap-4 sm:grid-cols-3">
          <FormSelectField
            control={form.control}
            name="city"
            label="City"
            searchable
            required
            options={cityOptions}
            placeholder={
              !stateWatch.trim()
                ? 'Select a state first'
                : citiesLoading
                  ? 'Loading…'
                  : 'Select city'
            }
            disabled={!stateWatch.trim() || citiesLoading}
            selectKey={stateForCities || 'no-state'}
            sortOptions
            isSubmitting={isSubmitting}
            emptyState={
              stateWatch.trim() && cityOptions.length === 0 && !citiesLoading && !citiesError
                ? {
                    when: true,
                    children: (
                      <p className="px-3 py-2 text-sm text-muted-foreground">
                        No cities available for this state.
                      </p>
                    ),
                  }
                : undefined
            }
          />
          <FormSelectField
            control={form.control}
            name="state"
            label="State"
            searchable
            required
            options={stateOptions}
            placeholder="Select State"
            loading={statesLoading}
            isSubmitting={isSubmitting}
            sortOptions
            emptyState={
              stateOptions.length === 0 && !statesLoading && !statesError
                ? {
                    when: true,
                    children: (
                      <p className="px-3 py-2 text-sm text-muted-foreground">
                        No states available.
                      </p>
                    ),
                  }
                : undefined
            }
          />
          <FormInputField
            control={form.control}
            name="zipcode"
            label="Zipcode"
            placeholder="10001"
            isSubmitting={isSubmitting}
            required
          />
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Occupation
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormSelectField
            control={form.control}
            name="occupationId"
            label="Occupation"
            searchable
            options={superviseeOccupationOptions}
            groups={superviseeOccupationGroups}
            placeholder="Select Occupation"
            isSubmitting={isSubmitting}
            required
            onValueChange={() => {
              form.setValue('specialtyId', '')
              form.clearErrors('specialtyId')
            }}
          />
          <FormSelectField
            control={form.control}
            name="specialtyId"
            label="Specialty"
            options={specialtyOptions}
            sortOptions
            placeholder="Select Specialty"
            isSubmitting={isSubmitting}
            disabled={!selectedOccupationId}
            selectKey={selectedOccupationId}
            emptySentinel={{ value: '__none__', label: 'None' }}
          />
        </div>
        {isPreceptee ? (
          // Students hold no credential yet — the program details replace it.
          <PrecepteeProgramFields isSubmitting={isSubmitting} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInputField
              control={form.control}
              name="title"
              label={SUPERVISEE_CREDENTIAL_TITLE_LABEL}
              placeholder={SUPERVISEE_CREDENTIAL_TITLE_PLACEHOLDER}
              isSubmitting={isSubmitting}
              required
            />
            {/* State tied to the credential (e.g. "AMFT (TX)") — matches signup */}
            <FormSelectField
              control={form.control}
              name="licensureState"
              label="State of Licensure"
              searchable
              options={licensureStateOptions}
              placeholder="Select state"
              isSubmitting={isSubmitting}
              required
            />
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {isMdOnly
            ? 'Medical Director Preferences'
            : isPreceptee
              ? 'Rotation Needs'
              : 'Supervision Needs'}
        </legend>

        {/* MD-only profiles have no supervision type to pick — hiding the
            permanently-disabled dropdown instead of showing a dead control
            (mirrors signup, where the type UI is absent for this variant). */}
        {isMdOnly || isPreceptee ? null : (
          <FormSelectField
            control={form.control}
            name="typeOfSupervisorNeeded"
            label="Type of Supervision Needed"
            options={supervisorTypeOptions}
            placeholder={
              supervisorTypesLoading
                ? 'Loading…'
                : !eligibilityComplete
                  ? SUPERVISION_TYPE_LOCKED_PLACEHOLDER
                  : noEligibleTypes
                    ? NO_ELIGIBLE_SUPERVISION_TYPES_PLACEHOLDER
                    : 'Select type of supervision'
            }
            loading={supervisorTypesLoading}
            disabled={supervisorTypesLoading || !eligibilityComplete || noEligibleTypes}
            isSubmitting={isSubmitting}
            selectKey={selectedOccupationId}
            required={!needsMedicalDirector}
            onValueChange={() => {
              form.setValue('superviseeOccupation', '')
              form.setValue('superviseeSpecialty', '')
              form.clearErrors(['superviseeOccupation', 'superviseeSpecialty'])
            }}
          />
        )}

        {isMdOnly && mdPreferredFields}

        {isMdOnly ? null : (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormSelectField
              control={form.control}
              name="superviseeOccupation"
              label={isPreceptee ? 'Preceptor Profession' : 'Occupation'}
              options={supervisionOccupationOptions}
              placeholder={
                !typeOfSupervisorNeeded
                  ? 'Select a type of supervision first'
                  : supervisionOccupationOptions.length === 0
                    ? isPreceptee
                      ? 'No preceptor professions available'
                      : 'No occupations available'
                    : isPreceptee
                      ? 'Select preceptor profession'
                      : 'Select occupation'
              }
              loading={supervisorTypesLoading}
              isSubmitting={isSubmitting || !typeOfSupervisorNeeded}
              selectKey={typeOfSupervisorNeeded}
              required={Boolean(typeOfSupervisorNeeded)}
              onValueChange={() => {
                form.setValue('superviseeSpecialty', '')
                form.clearErrors('superviseeSpecialty')
              }}
            />

            <FormSelectField
              control={form.control}
              name="superviseeSpecialty"
              label="Specialty"
              options={supervisionSpecialtyOptions}
              sortOptions
              placeholder={
                !superviseeOccupation
                  ? 'Select an occupation first'
                  : supervisionSpecialtyOptions.length === 0
                    ? 'No specialties available'
                    : 'Select specialty'
              }
              loading={supervisorTypesLoading}
              isSubmitting={isSubmitting || !superviseeOccupation}
              selectKey={`${typeOfSupervisorNeeded}-${superviseeOccupation}`}
            />
          </div>
        )}

        <FormField
          control={form.control}
          name="stateOfLicensure"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {isPreceptee
                  ? 'States Where You Can Complete Your Rotation'
                  : 'States of Licensure'}{' '}
                <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <TagInput
                  options={stateOptions}
                  value={field.value ?? []}
                  onChange={field.onChange}
                  placeholder="Select States..."
                  disabled={isSubmitting}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {isMdOnly ? null : (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormSelectField
              control={form.control}
              name="howSoonLooking"
              label="How Soon Do You Need Supervision?"
              options={howSoonOptions}
              placeholder="Select Timeline"
              isSubmitting={isSubmitting}
              required
            />
            {howSoonLooking === 'CUSTOM_DATE' && (
              <FormInputField
                control={form.control}
                name="lookingDate"
                label="Looking Date"
                type="date"
                isSubmitting={isSubmitting}
                required
              />
            )}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormSelectField
            control={form.control}
            name="preferredFormat"
            label="Preferred Format"
            options={SUPERVISEE_PROFILE_FORMAT_OPTIONS}
            placeholder="Select Format"
            isSubmitting={isSubmitting}
            required
          />
          <FormSelectField
            control={form.control}
            name="availability"
            label="Availability"
            options={availabilityOptions}
            placeholder="Select Availability"
            isSubmitting={isSubmitting}
            required
          />
        </div>
        {showSupervisionHours && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormSelectField
              control={form.control}
              name="supervisionHoursNeeded"
              label="Supervision Hours Needed"
              options={SUPERVISION_HOURS_NEEDED_OPTIONS}
              placeholder="Select Hours"
              isSubmitting={isSubmitting}
              required
            />
          </div>
        )}

        {isMdOnly && mdTimingFields}
      </fieldset>

      {isMdOnly ? null : (
        <fieldset className="space-y-4">
          <FormSelectField
            control={form.control}
            name="budgetRangeType"
            label="Budget Type"
            // Preceptorships are hourly only (same rule as the preceptee signup).
            options={
              isPreceptee
                ? SUPERVISEE_PROFILE_BUDGET_TYPE_OPTIONS.filter((o) => o.value === 'HOURLY')
                : SUPERVISEE_PROFILE_BUDGET_TYPE_OPTIONS
            }
            placeholder={isPreceptee ? 'Hourly' : 'Select Budget Type'}
            isSubmitting={isSubmitting}
            required
          />
          {budgetRangeType === 'MONTHLY' ? (
            /* Monthly budgets are a single amount stored in budgetRangeEnd (start is 0) */
            <FormInputField
              control={form.control}
              name="budgetRangeEnd"
              label="Monthly Budget ($)"
              type="number"
              numberValue
              min={0}
              placeholder="1500"
              isSubmitting={isSubmitting}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormInputField
                control={form.control}
                name="budgetRangeStart"
                label="Budget Min ($)"
                type="number"
                numberValue
                min={0}
                placeholder="0"
                isSubmitting={isSubmitting}
              />
              <FormInputField
                control={form.control}
                name="budgetRangeEnd"
                label="Budget Max ($)"
                type="number"
                numberValue
                min={0}
                placeholder="200"
                isSubmitting={isSubmitting}
              />
            </div>
          )}
        </fieldset>
      )}

      {/* ── About — the single description serves the MD need for an MD-only
          profile (mirrors signup, which copies it into mdIdealDescription) ── */}
      <fieldset className="space-y-4">
        <FormField
          control={form.control}
          name="idealSupervisor"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {isMdOnly
                  ? 'Describe Your Ideal Medical Director'
                  : 'Describe Your Ideal Supervisor'}{' '}
                <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Textarea {...field} value={field.value ?? ''} rows={4} disabled={isSubmitting} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </fieldset>

      {/* ── Medical Director — own section for supervision users; checking the
          box reveals the MD-specific required fields (md* columns). MD-only
          profiles do not render this section at all — their MD fields live in
          the Medical Director Preferences section above, in signup order. ── */}
      {!isMdOnly && !isPreceptee && (
        <fieldset className="space-y-4">
          <legend className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Medical Director Needs
          </legend>

          {isMdOnly || isPreceptee ? null : (
            <FormField
              control={form.control}
              name="needsMedicalDirector"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-start gap-3">
                    <FormControl>
                      <Checkbox
                        checked={field.value ?? false}
                        disabled={isSubmitting}
                        onCheckedChange={(checked) => {
                          field.onChange(checked === true)
                          if (checked === true) {
                            form.clearErrors('typeOfSupervisorNeeded')
                          } else {
                            form.clearErrors([
                              'mdPreferredOccupation',
                              'mdPreferredSpecialty',
                              'mdHowSoonLooking',
                              'mdLookingDate',
                              'mdMonthlyBudget',
                              'mdIdealDescription',
                            ])
                          }
                        }}
                        className="mt-0.5 shrink-0"
                      />
                    </FormControl>
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-foreground">
                        I need a Medical Director
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Can be combined with a supervision type above, or selected on its own.
                      </p>
                    </div>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {needsMedicalDirector && (
            <>
              {mdPreferredFields}
              {mdTimingFields}
              {!isMdOnly && (
                <FormField
                  control={form.control}
                  name="mdIdealDescription"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Describe Your Ideal Medical Director{' '}
                        <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          value={field.value ?? ''}
                          rows={4}
                          maxLength={500}
                          disabled={isSubmitting}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </>
          )}
        </fieldset>
      )}

      <fieldset className="space-y-4">
        <FormField
          control={form.control}
          name="introduction"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Introduce Yourself <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  value={field.value ?? ''}
                  rows={4}
                  maxLength={500}
                  disabled={isSubmitting}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </fieldset>
    </div>
  )
}
