'use client'

import { useEffect, useMemo, useRef } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { useWatch } from 'react-hook-form'

import { IdentityPreferenceFields } from '@/components/forms/IdentityPreferenceFields'
import { LicenseEntriesField } from '@/components/forms/LicenseEntriesField'
import { RateSuggestion } from '@/components/forms/RateSuggestion'
import { ProfilePhotoField } from '@/components/profile-photo/ProfilePhotoField'
import {
  OFFERING_SUPERVISOR_TYPE_NAMES,
  type OfferingKey,
  PROFESSIONAL_CREDENTIALS_HELPER_TEXT,
  PROFESSIONAL_CREDENTIALS_MAX_LENGTH,
  yearsOfExperienceOptions,
} from '@/components/Signup/schema'
import { BoardCertificationEntriesField } from '@/components/Signup/SupervisorSignupForm/BoardCertificationEntriesField'
import { OfferingCredentialsFields } from '@/components/Signup/SupervisorSignupForm/OfferingCredentialsFields'
import { Checkbox } from '@/components/ui/checkbox'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { FormInputField } from '@/components/ui/form-input-field'
import { FormSelectField } from '@/components/ui/form-select-field'
import { PhoneInput } from '@/components/ui/PhoneInput'
import { Switch } from '@/components/ui/switch'
import { TagInput } from '@/components/ui/tag-input'
import { Textarea } from '@/components/ui/textarea'
import { UploadFile } from '@/components/ui/upload-file'
import type { SelectOption } from '@/lib/api/options'
import {
  type EditSupervisorProfileFormValues,
  getSupervisorLicenseEntryDefaults,
  SUPERVISOR_PROFILE_FEE_TYPE_OPTIONS,
  SUPERVISOR_PROFILE_FORMAT_OPTIONS,
} from '@/lib/forms/supervisor-profile-edit'
import {
  useAvailabilityOptions,
  useCertificateOptions,
  useCitiesOptions,
  usePatientPopulationOptions,
  useStatesOptions,
  useSupervisorTypesData,
} from '@/lib/hooks'
import { resolveCertificationSelection } from '@/lib/utils/certifications'
import { DOCUMENT_ACCEPT } from '@/lib/utils/document-upload'
import {
  requiresWeeklyHoursAvailable,
  WEEKLY_HOURS_AVAILABLE_OPTIONS,
} from '@/lib/utils/profile-formatters'
import {
  isMedicalDirectorType,
  isPreceptorType,
  resolveSupervisorTypeCode,
  supervisionTypeDisplayLabel,
  SUPERVISOR_TYPE_CODES,
} from '@/lib/utils/supervisee-eligibility'
import {
  allowedSupervisionFeeTypes,
  getSupervisorCredentialSelectOptions,
  hasLegacyMonthlyFee,
  isPhysicianSupervisorType,
  PHYSICIAN_CERTIFICATIONS_DISABLED_MESSAGE,
} from '@/lib/utils/supervisor-type'
import type { SupervisorProfileData } from '@/types/supervisor-profile'

const yearsOfExperienceSelectOptions: SelectOption[] = yearsOfExperienceOptions.map((v) => ({
  value: v,
  label: v,
}))

export interface SupervisorProfileEditFieldsProps {
  form: UseFormReturn<EditSupervisorProfileFormValues>
  profile: SupervisorProfileData
  isSubmitting: boolean
  /** Changes when the parent syncs the form (e.g. `form.reset`) so city is not cleared on full-form sync. */
  locationSyncEpoch?: string | number
}

export function SupervisorProfileEditFields({
  form,
  profile,
  isSubmitting,
  locationSyncEpoch = '',
}: SupervisorProfileEditFieldsProps) {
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

  const { data: supervisorTypesData = [], isLoading: supervisorTypesLoading } =
    useSupervisorTypesData()
  const { data: availabilityOptions = [] } = useAvailabilityOptions()
  const { data: certificationOptions = [] } = useCertificateOptions()
  const { data: patientPopulationOptions = [] } = usePatientPopulationOptions()

  const supervisorTypeWatch = useWatch({ control: form.control, name: 'supervisorType' }) ?? ''
  const supervisorOccupationWatch =
    useWatch({ control: form.control, name: 'supervisorOccupation' }) ?? ''
  const [specialtyWatch = '', yearsOfExperienceWatch = '', cityWatch = '', zipcodeWatch = ''] =
    useWatch({
      control: form.control,
      name: ['supervisorSpecialty', 'yearsOfExperience', 'city', 'zipcode'],
    })
  const offerSupervisingPhysician =
    useWatch({ control: form.control, name: 'offerSupervisingPhysician' }) ?? false
  const offerCollaboratingPhysician =
    useWatch({ control: form.control, name: 'offerCollaboratingPhysician' }) ?? false
  const boardCertified = useWatch({ control: form.control, name: 'boardCertified' }) ?? false

  // Medical Director and Preceptor profiles cannot switch type (dedicated
  // signup paths, no dual roles); conversely no other profile may switch INTO
  // either of them from edit.
  const isMedicalDirectorProfile = isMedicalDirectorType({
    name: profile.supervisorType ?? '',
  })
  const isPreceptorProfile = isPreceptorType({ name: profile.supervisorType ?? '' })
  const isTypeLocked = isMedicalDirectorProfile || isPreceptorProfile

  const supervisorTypeOptions = useMemo<SelectOption[]>(
    () =>
      supervisorTypesData
        .filter(
          (t) =>
            (isMedicalDirectorProfile || !isMedicalDirectorType(t)) &&
            (isPreceptorProfile || !isPreceptorType(t)),
        )
        // Labels use the shared display override; the stored value stays the type name.
        .map((t) => ({ label: supervisionTypeDisplayLabel(t.name), value: t.name })),
    [supervisorTypesData, isMedicalDirectorProfile, isPreceptorProfile],
  )

  const medicalDirectorType = useMemo(
    () => supervisorTypesData.find((t) => isMedicalDirectorType(t)),
    [supervisorTypesData],
  )
  const supervisingType = useMemo(
    () =>
      supervisorTypesData.find(
        (t) => resolveSupervisorTypeCode(t) === SUPERVISOR_TYPE_CODES.SUPERVISING_PHYSICIAN,
      ),
    [supervisorTypesData],
  )
  const collaboratingType = useMemo(
    () =>
      supervisorTypesData.find(
        (t) => resolveSupervisorTypeCode(t) === SUPERVISOR_TYPE_CODES.COLLABORATING_PHYSICIAN,
      ),
    [supervisorTypesData],
  )

  // Physician specialties for board certifications — independent of the chosen
  // occupation (every MD-type occupation carries the same specialty list).
  const boardCertSpecialtyOptions = useMemo<SelectOption[]>(() => {
    const source = medicalDirectorType?.occupations.find(
      (occupation) => occupation.specialties.length > 0,
    )
    return source?.specialties.map((s) => ({ label: s.name, value: s.name })) ?? []
  }, [medicalDirectorType])

  const supervisionOccupationOptions = useMemo<SelectOption[]>(() => {
    if (!supervisorTypeWatch) return []
    const selected = supervisorTypesData.find((t) => t.name === supervisorTypeWatch)
    return selected?.occupations.map((o) => ({ label: o.name, value: o.name })) ?? []
  }, [supervisorTypeWatch, supervisorTypesData])

  const supervisionSpecialtyOptions = useMemo<SelectOption[]>(() => {
    if (!supervisorTypeWatch || !supervisorOccupationWatch) return []
    const selected = supervisorTypesData.find((t) => t.name === supervisorTypeWatch)
    const occ = selected?.occupations.find((o) => o.name === supervisorOccupationWatch)
    return occ?.specialties.map((s) => ({ label: s.name, value: s.name })) ?? []
  }, [supervisorTypeWatch, supervisorOccupationWatch, supervisorTypesData])

  const physicianSupervisorType = isPhysicianSupervisorType(supervisorTypeWatch)
  const credentialOptions = useMemo<SelectOption[]>(() => {
    const selected = supervisorTypesData.find((t) => t.name === supervisorTypeWatch)
    const occ = selected?.occupations.find((o) => o.name === supervisorOccupationWatch)
    return getSupervisorCredentialSelectOptions(selected, occ)
  }, [supervisorTypeWatch, supervisorOccupationWatch, supervisorTypesData])
  const licenseTypeDisabled = supervisorTypesLoading || !supervisorOccupationWatch

  /** "Please confirm" flags for the prefilled entries (legacy-migrated licenses). */
  const licenseEntriesNeedingReview = useMemo(
    () => getSupervisorLicenseEntryDefaults(profile).entriesNeedingReview,
    [profile],
  )

  /** Options change with supervisor type/occupation, so per-entry license types reset. */
  const resetLicenseEntryTypes = () => {
    const licenses = form.getValues('licenses') ?? []
    form.setValue(
      'licenses',
      licenses.map((license) => ({ ...license, licenseType: '' })),
    )
  }

  // Medical Directors are monthly-only; everyone else is hourly-only, except a
  // profile already saved as monthly, which keeps that option until it switches.
  const allowedFeeTypes = allowedSupervisionFeeTypes(
    supervisorTypeWatch,
    profile.supervisionFeeType,
  )
  const feeTypeOptions = SUPERVISOR_PROFILE_FEE_TYPE_OPTIONS.filter((o) =>
    (allowedFeeTypes as string[]).includes(o.value),
  )
  const supervisionFeeTypeWatch = useWatch({ control: form.control, name: 'supervisionFeeType' })
  const supervisionFeeAmountWatch = useWatch({
    control: form.control,
    name: 'supervisionFeeAmount',
  })
  useEffect(() => {
    if (
      supervisionFeeTypeWatch &&
      !(allowedFeeTypes as string[]).includes(supervisionFeeTypeWatch)
    ) {
      form.setValue('supervisionFeeType', allowedFeeTypes[0], { shouldValidate: false })
      form.clearErrors('supervisionFeeType')
    }
  }, [allowedFeeTypes, supervisionFeeTypeWatch, form])
  const showLegacyMonthlyHint = hasLegacyMonthlyFee(supervisorTypeWatch, supervisionFeeTypeWatch)

  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        <FormField
          control={form.control}
          name="uploadProfilePhoto"
          render={({ field }) => (
            <FormItem className="flex w-full flex-col items-center gap-1">
              <FormLabel>
                Profile Photo <span className="text-destructive">*</span>
              </FormLabel>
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
        <FormInputField
          control={form.control}
          name="professionalCredentials"
          label="Professional Credentials"
          placeholder="Ph.D., NCC, LPC-S (AL)"
          description={PROFESSIONAL_CREDENTIALS_HELPER_TEXT}
          maxLength={PROFESSIONAL_CREDENTIALS_MAX_LENGTH}
          normalizeEmptyToString
          isSubmitting={isSubmitting}
        />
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
            required
            placeholder="10001"
            isSubmitting={isSubmitting}
          />
        </div>
        <FormInputField
          control={form.control}
          name="website"
          label="Website"
          placeholder="https://example.com"
          normalizeEmptyToString
          isSubmitting={isSubmitting}
        />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          License &amp; Credentials
        </legend>
        <div>
          <FormSelectField
            control={form.control}
            name="supervisorType"
            label="Supervisor Type"
            required
            options={supervisorTypeOptions}
            placeholder={supervisorTypesLoading ? 'Loading…' : 'Select supervisor type'}
            loading={supervisorTypesLoading}
            disabled={isTypeLocked}
            isSubmitting={isSubmitting}
            emptySentinel={{ value: '__none__', label: 'None' }}
            onValueChange={() => {
              form.setValue('supervisorOccupation', '')
              form.setValue('supervisorSpecialty', '')
              form.setValue('degreeType', '')
              form.setValue('certification', [])
              resetLicenseEntryTypes()
              form.clearErrors([
                'supervisorOccupation',
                'supervisorSpecialty',
                'degreeType',
                'certification',
                'licenses',
              ])
            }}
          />
          {isTypeLocked ? (
            <p className="mt-1 text-xs text-muted-foreground">
              The supervisor type cannot be changed for{' '}
              {isPreceptorProfile ? 'Preceptors' : 'Medical Directors'}.
            </p>
          ) : null}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormSelectField
            control={form.control}
            name="supervisorOccupation"
            label="Occupation"
            required
            options={supervisionOccupationOptions}
            placeholder={
              !supervisorTypeWatch ? 'Select a supervisor type first' : 'Select occupation'
            }
            loading={supervisorTypesLoading}
            disabled={supervisorTypesLoading || !supervisorTypeWatch}
            selectKey={supervisorTypeWatch}
            isSubmitting={isSubmitting}
            onValueChange={() => {
              form.setValue('supervisorSpecialty', '')
              form.setValue('degreeType', '')
              resetLicenseEntryTypes()
              form.clearErrors(['supervisorSpecialty', 'degreeType', 'licenses'])
            }}
          />
          <FormSelectField
            control={form.control}
            name="supervisorSpecialty"
            label="Specialty"
            options={supervisionSpecialtyOptions}
            sortOptions
            placeholder="Select specialty (Optional)"
            loading={supervisorTypesLoading}
            disabled={supervisorTypesLoading || !supervisorOccupationWatch}
            selectKey={`${supervisorTypeWatch}-${supervisorOccupationWatch}`}
            isSubmitting={isSubmitting}
            emptySentinel={{ value: '__none__', label: 'None' }}
          />
        </div>
        {physicianSupervisorType ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormSelectField
              control={form.control}
              name="degreeType"
              label="Degree Type"
              required
              options={credentialOptions}
              placeholder="Select degree type"
              loading={supervisorTypesLoading}
              disabled={supervisorTypesLoading}
              selectKey={supervisorOccupationWatch}
              isSubmitting={isSubmitting}
              emptySentinel={{ value: '__none__', label: 'None' }}
            />
          </div>
        ) : null}
        <LicenseEntriesField
          licenseTypeOptions={credentialOptions}
          stateOptions={stateOptions}
          licenseTypesLoading={supervisorTypesLoading}
          licenseTypeDisabled={licenseTypeDisabled}
          licenseTypePlaceholder={
            licenseTypeDisabled ? 'Select an occupation first' : 'Select license type'
          }
          licenseTypeSelectKey={supervisorOccupationWatch}
          isSubmitting={isSubmitting}
          entriesNeedingReview={licenseEntriesNeedingReview}
        />

        {/* Optional replacement for the license/verification document stored at
            signup — the backend keeps the existing file when none is chosen. */}
        <FormField
          control={form.control}
          name="licenseDoc"
          render={({ field: { value, onChange, onBlur, ref } }) => (
            <FormItem>
              <FormLabel>License or Verification Document (Optional)</FormLabel>
              <FormControl>
                <UploadFile
                  inputRef={ref}
                  value={value}
                  onChange={onChange}
                  onBlur={onBlur}
                  accept={DOCUMENT_ACCEPT}
                  uploadTitle="Upload license or verification document"
                  uploadHint="PDF, JPG, or PNG (max 5 MB) · Click to browse"
                  removeFileAriaLabel="Remove license document"
                  disabled={isSubmitting}
                />
              </FormControl>
              {profile.licenseFileName && !(value instanceof File) ? (
                <p className="text-sm text-muted-foreground">
                  Current document: <span className="font-medium">{profile.licenseFileName}</span> —
                  upload a new file to replace it.
                </p>
              ) : null}
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormSelectField
            control={form.control}
            name="yearsOfExperience"
            label="Years of Experience"
            required
            options={yearsOfExperienceSelectOptions}
            placeholder="Select Years of Experience"
            isSubmitting={isSubmitting}
          />
          <FormInputField
            control={form.control}
            name="npiNumber"
            label="NPI Number"
            placeholder="Enter your NPI Number"
            isSubmitting={isSubmitting}
          />
        </div>
        {!isMedicalDirectorProfile ? (
          <FormField
            control={form.control}
            name="certification"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Certifications</FormLabel>
                <FormControl>
                  <div
                    title={
                      physicianSupervisorType
                        ? PHYSICIAN_CERTIFICATIONS_DISABLED_MESSAGE
                        : undefined
                    }
                  >
                    <TagInput
                      options={certificationOptions}
                      value={field.value ?? []}
                      onChange={(v) =>
                        field.onChange(resolveCertificationSelection(field.value ?? [], v))
                      }
                      placeholder={
                        physicianSupervisorType
                          ? 'Not applicable for this supervisor type'
                          : 'Select Certifications...'
                      }
                      disabled={physicianSupervisorType || isSubmitting}
                    />
                  </div>
                </FormControl>
                {physicianSupervisorType ? (
                  <p className="text-xs text-muted-foreground">
                    {PHYSICIAN_CERTIFICATIONS_DISABLED_MESSAGE}
                  </p>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />
        ) : null}
      </fieldset>

      {isMedicalDirectorProfile ? (
        <fieldset className="space-y-4">
          <legend className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Board Certification
          </legend>
          <FormField
            control={form.control}
            name="boardCertified"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Board Certified?</FormLabel>
                <FormControl>
                  <div className="flex h-10 items-center justify-between rounded-lg border border-input bg-card px-3">
                    <span className="text-sm text-muted-foreground">
                      {field.value ? 'Yes' : 'No'}
                    </span>
                    <Switch
                      checked={field.value ?? false}
                      disabled={isSubmitting}
                      onCheckedChange={(checked) => {
                        field.onChange(checked)
                        if (!checked) form.clearErrors('boardCertifications')
                      }}
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {boardCertified ? (
            <BoardCertificationEntriesField
              specialtyOptions={boardCertSpecialtyOptions}
              specialtiesLoading={supervisorTypesLoading}
              isSubmitting={isSubmitting}
            />
          ) : null}
        </fieldset>
      ) : null}

      {isMedicalDirectorProfile ? (
        <fieldset className="space-y-4">
          <legend className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Additional Physician Offerings
          </legend>
          <p className="text-sm text-muted-foreground">
            Also offer your services as a Supervising and/or Collaborating Physician. Each offering
            requires its own credentials.
          </p>
          {[
            {
              key: 'supervising' as OfferingKey,
              fieldName: 'offerSupervisingPhysician' as const,
              typeData: supervisingType,
              checked: offerSupervisingPhysician,
            },
            {
              key: 'collaborating' as OfferingKey,
              fieldName: 'offerCollaboratingPhysician' as const,
              typeData: collaboratingType,
              checked: offerCollaboratingPhysician,
            },
          ].map(({ key, fieldName, typeData, checked }) => (
            <div key={key} className="space-y-4">
              <FormField
                control={form.control}
                name={fieldName}
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-start gap-3">
                      <FormControl>
                        <Checkbox
                          checked={field.value ?? false}
                          disabled={isSubmitting}
                          onCheckedChange={(isChecked) => {
                            field.onChange(isChecked === true)
                            if (isChecked !== true) form.clearErrors(`offerings.${key}`)
                          }}
                          className="mt-0.5 shrink-0"
                        />
                      </FormControl>
                      <p className="text-sm font-medium text-foreground">
                        Offer as {OFFERING_SUPERVISOR_TYPE_NAMES[key]}
                      </p>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {checked ? (
                <OfferingCredentialsFields
                  offeringKey={key}
                  title={`${OFFERING_SUPERVISOR_TYPE_NAMES[key]} Credentials`}
                  typeData={typeData}
                  stateOptions={stateOptions}
                  supervisorTypesLoading={supervisorTypesLoading}
                  isSubmitting={isSubmitting}
                />
              ) : null}
            </div>
          ))}
        </fieldset>
      ) : null}

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Practice Details
        </legend>
        {/* Clinical-supervision field — a plain Medical Director (no physician
            offerings) has no patient population. */}
        {(!isMedicalDirectorProfile ||
          offerSupervisingPhysician ||
          offerCollaboratingPhysician) && (
          <FormField
            control={form.control}
            name="patientPopulation"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Patient Population <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <TagInput
                    options={patientPopulationOptions}
                    value={field.value ?? []}
                    onChange={field.onChange}
                    placeholder="Select Patient Populations..."
                    disabled={isSubmitting}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormSelectField
            control={form.control}
            name="supervisionFormat"
            label="Supervision Format"
            required
            options={SUPERVISOR_PROFILE_FORMAT_OPTIONS}
            placeholder="Select Format"
            isSubmitting={isSubmitting}
            emptySentinel={{ value: '__none__', label: 'None' }}
          />
          <FormSelectField
            control={form.control}
            name="availability"
            label="Availability"
            required
            options={availabilityOptions}
            placeholder="Select Availability"
            isSubmitting={isSubmitting}
            emptySentinel={{ value: '__none__', label: 'None' }}
          />
        </div>
        {requiresWeeklyHoursAvailable(supervisorTypeWatch) && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormSelectField
              control={form.control}
              name="weeklyHoursAvailable"
              label="Hours Available Weekly"
              required
              options={WEEKLY_HOURS_AVAILABLE_OPTIONS}
              placeholder="Select Hours"
              isSubmitting={isSubmitting}
            />
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormSelectField
            control={form.control}
            name="supervisionFeeType"
            label="Fee Type"
            required
            options={feeTypeOptions}
            placeholder="Select Fee Type"
            isSubmitting={isSubmitting}
          />
          <FormInputField
            control={form.control}
            name="supervisionFeeAmount"
            label="Fee Amount"
            required
            type="number"
            numberValue
            min={1}
            startAdornment="$"
            placeholder="Enter Fee Amount"
            isSubmitting={isSubmitting}
          />
        </div>
        <RateSuggestion
          input={{
            supervisorType: supervisorTypeWatch,
            occupation: supervisorOccupationWatch,
            specialty: specialtyWatch,
            yearsOfExperience: yearsOfExperienceWatch,
            city: cityWatch,
            state: stateWatch,
            zipcode: zipcodeWatch,
          }}
          currentFee={{ amount: supervisionFeeAmountWatch, feeType: supervisionFeeTypeWatch }}
          disabled={isSubmitting}
          onApply={({ suggestedRate, feeType }) => {
            // Also switches a legacy monthly profile to Hourly, so an hourly
            // suggestion is never saved as a monthly fee.
            form.setValue('supervisionFeeType', feeType, { shouldDirty: true })
            form.setValue('supervisionFeeAmount', suggestedRate, { shouldDirty: true })
            form.clearErrors(['supervisionFeeType', 'supervisionFeeAmount'])
          }}
        />
        {showLegacyMonthlyHint && (
          <p className="-mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
            Monthly fees aren&apos;t billed through Find a Supervisor. Switch to Hourly and enter
            your hourly rate to send agreements with in-app payments — once saved, Monthly is no
            longer available.
          </p>
        )}
        <FormField
          control={form.control}
          name="acceptingSupervisees"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <FormLabel className="text-sm font-medium">Accepting Supervisees</FormLabel>
                <p className="text-xs text-muted-foreground">
                  Toggle to indicate if you are currently accepting new supervisees
                </p>
              </div>
              <FormControl>
                <Switch
                  checked={field.value ?? true}
                  onCheckedChange={field.onChange}
                  disabled={isSubmitting}
                />
              </FormControl>
            </FormItem>
          )}
        />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          About You
        </legend>
        <FormField
          control={form.control}
          name="professionalSummary"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Professional Summary <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  value={field.value ?? ''}
                  placeholder="Enter your Professional Summary"
                  rows={3}
                  disabled={isSubmitting}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="describeYourself"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Describe Yourself <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  value={field.value ?? ''}
                  placeholder="Please describe yourself..."
                  rows={3}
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
