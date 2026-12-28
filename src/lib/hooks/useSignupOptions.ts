import { useQuery } from '@tanstack/react-query'

import {
  fetchOptions,
  fetchSpecialtiesByOccupation,
  fetchSupervisorTypesData,
  type OptionsParam,
  type SelectOption,
  type SupervisorTypeData,
} from '@/lib/api/options'
import { useOccupations } from '@/lib/hooks/useCategories'
import { sortCertificationOptions } from '@/lib/utils/certifications'

// Options rarely change — cache for 10 minutes
const STALE_TIME = 10 * 60 * 1000

function useSignupOption(
  param: OptionsParam,
  select?: (options: SelectOption[]) => SelectOption[],
) {
  return useQuery<SelectOption[]>({
    queryKey: ['signup-options', param],
    queryFn: () => fetchOptions(param),
    select,
    staleTime: STALE_TIME,
  })
}

export function useCertificateOptions() {
  return useSignupOption('certificate', sortCertificationOptions)
}

/** Alphabetical — the API returns these in age order, which reads as random in a long list. */
const sortByLabel = (options: SelectOption[]) =>
  [...options].sort((a, b) => a.label.localeCompare(b.label))

export function usePatientPopulationOptions() {
  return useSignupOption('patientPopulation', sortByLabel)
}

export function useLicenseTypeOptions() {
  return useSignupOption('licenseType')
}

export function useAvailabilityOptions() {
  return useSignupOption('availability')
}

export function useHowSoonOptions() {
  return useSignupOption('howSoon')
}

export function useSupervisorTypeOptions() {
  return useSignupOption('supervisorType')
}

export function useSupervisorTypesData() {
  return useQuery<SupervisorTypeData[]>({
    queryKey: ['supervisor-types-data'],
    queryFn: fetchSupervisorTypesData,
    staleTime: STALE_TIME,
  })
}

export function useSalaryRangesOptions() {
  return useSignupOption('salaryRanges')
}

export function useFormatOptions() {
  return useSignupOption('format')
}

export function useBudgetTypeOptions() {
  return useSignupOption('budgetType')
}

/**
 * Occupation dropdown options from GET /api/categories/occupations (same as job_finder `useOccupations`).
 * `includeAll` also returns `isDropdown=false` rows — required for the supervision-only
 * supervisee occupations, which are hidden from the job-board dropdown.
 */
export function useOccupationOptions(params?: { includeAll?: boolean }) {
  const q = useOccupations({ limit: 0, ...params })
  return {
    ...q,
    data: q.data?.data?.map((o) => ({ label: o.name, value: String(o.id) })),
  }
}

/**
 * Fetches specialty options for a given occupation.
 * Mirrors the job_finder dependency pattern: disabled/empty until an
 * occupationId is selected, then re-queries automatically.
 */
export function useSpecialtiesByOccupation(occupationId: string) {
  return useQuery<SelectOption[]>({
    queryKey: ['signup-options', 'specialty', occupationId],
    queryFn: () => fetchSpecialtiesByOccupation(occupationId),
    enabled: occupationId.length > 0,
    staleTime: STALE_TIME,
  })
}

// ─── Composite hooks ──────────────────────────────────────────────────────────

export type SignupOptionsResult<T extends Record<string, ReturnType<typeof useSignupOption>>> =
  T & {
    isLoading: boolean
    isError: boolean
  }

export function useSupervisorFormOptions() {
  const certificates = useCertificateOptions()
  const patientPopulations = usePatientPopulationOptions()
  const licenseTypes = useLicenseTypeOptions()
  const supervisorTypes = useSupervisorTypeOptions()
  const availability = useAvailabilityOptions()
  const occupations = useOccupationOptions()

  return {
    certificates,
    patientPopulations,
    licenseTypes,
    supervisorTypes,
    availability,
    occupations,
    isLoading:
      certificates.isLoading ||
      patientPopulations.isLoading ||
      licenseTypes.isLoading ||
      supervisorTypes.isLoading ||
      availability.isLoading ||
      occupations.isLoading,
    isError:
      certificates.isError ||
      patientPopulations.isError ||
      licenseTypes.isError ||
      supervisorTypes.isError ||
      availability.isError ||
      occupations.isError,
  }
}

export function useSuperviseeFormOptions() {
  const availability = useAvailabilityOptions()
  const howSoon = useHowSoonOptions()
  const supervisorTypes = useSupervisorTypeOptions()
  const supervisorTypesData = useSupervisorTypesData()
  const salaryRanges = useSalaryRangesOptions()
  // Supervisee occupations are supervision-only rows hidden from the job board
  const occupations = useOccupationOptions({ includeAll: true })

  return {
    availability,
    howSoon,
    supervisorTypes,
    supervisorTypesData,
    salaryRanges,
    occupations,
    isLoading:
      availability.isLoading ||
      howSoon.isLoading ||
      supervisorTypes.isLoading ||
      supervisorTypesData.isLoading ||
      salaryRanges.isLoading ||
      occupations.isLoading,
    isError:
      availability.isError ||
      howSoon.isError ||
      supervisorTypes.isError ||
      supervisorTypesData.isError ||
      salaryRanges.isError ||
      occupations.isError,
  }
}
