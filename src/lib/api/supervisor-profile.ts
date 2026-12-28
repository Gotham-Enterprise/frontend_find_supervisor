import {
  appendIdentityPreferencesToFormData,
  type IdentityPreferencePayload,
} from '@/lib/forms/identity-preferences'
import type { ApiResponse } from '@/types'
import type { SupervisorProfileData } from '@/types/supervisor-profile'

import { apiClient } from './client'
import type { BoardCertificationPayload, OfferingPayload } from './signup'

/** GET /supervision/supervisor/profile?id=<id> — supervisor profile for that userId (own profile uses `useUser().id`). */
export async function getSupervisorProfileById(id: string): Promise<SupervisorProfileData> {
  const { data } = await apiClient.get<ApiResponse<SupervisorProfileData>>(
    '/supervision/supervisor/profile',
    { params: { id } },
  )
  return data.data
}

/** One license per entry; `licenseType` is omitted for physicians (degreeType is shared). */
export interface LicenseEntryPayload {
  licenseType?: string
  licenseNumber: string
  state: string
  licenseExpiration: string
}

export interface UpdateSupervisorProfilePayload {
  fullName?: string
  /** Pronouns / gender identity / languages + visibility flags — full replace when present. */
  identity?: IdentityPreferencePayload
  contactNumber?: string
  city?: string
  state?: string
  zipcode?: string
  occupation?: string
  specialty?: string
  website?: string
  degreeType?: string
  supervisorType?: string
  /** Full replace: every license the supervisor holds, each with its state. */
  licenses?: LicenseEntryPayload[]
  /** Medical Director only — full replace; empty array clears all offerings. */
  offerings?: OfferingPayload[]
  /** Medical Director only — full replace; empty array clears all certifications. */
  boardCertifications?: BoardCertificationPayload[]
  yearsOfExperience?: string
  npiNumber?: string
  certification?: string[]
  patientPopulation?: string[]
  supervisionFormat?: string
  availability?: string
  /** "Hours Available Weekly" range code; omitted for Medical Directors. */
  weeklyHoursAvailable?: string
  acceptingSupervisees?: boolean
  describeYourself?: string
  supervisionFeeType?: string
  supervisionFeeAmount?: number
  professionalSummary?: string
  /** Post-nominal letters after the name; empty string clears the stored value. */
  professionalCredentials?: string
  uploadProfilePhoto?: File
  uploadLicense?: File
  /** Per-offering license/verification documents (Medical Director offerings). */
  uploadOfferingDocSupervising?: File
  uploadOfferingDocCollaborating?: File
}

/** PUT /supervision/supervisor/profile — update the authenticated supervisor's own profile. */
export async function updateSupervisorProfile(
  payload: UpdateSupervisorProfilePayload,
): Promise<SupervisorProfileData> {
  const fd = new FormData()

  const {
    uploadProfilePhoto,
    uploadLicense,
    uploadOfferingDocSupervising,
    uploadOfferingDocCollaborating,
    certification,
    licenses,
    offerings,
    boardCertifications,
    patientPopulation,
    acceptingSupervisees,
    supervisionFeeAmount,
    professionalCredentials,
    identity,
    ...rest
  } = payload

  for (const [key, value] of Object.entries(rest)) {
    if (value !== undefined && value !== null && value !== '') {
      fd.append(key, String(value))
    }
  }

  // Lists are sent as JSON and the gender fields always present, so clearing persists.
  if (identity) {
    appendIdentityPreferencesToFormData(fd, identity)
  }

  // Sent even when empty so the backend can clear the optional value.
  if (professionalCredentials !== undefined) {
    fd.append('professionalCredentials', professionalCredentials.trim())
  }

  if (acceptingSupervisees !== undefined) {
    fd.append('acceptingSupervisees', String(acceptingSupervisees))
  }

  if (supervisionFeeAmount !== undefined) {
    fd.append('supervisionFeeAmount', String(supervisionFeeAmount))
  }

  // Optional: an empty value is sent when none are selected so the backend clears the list.
  if (certification) {
    if (certification.length === 0) fd.append('certification', '')
    certification.forEach((c) => fd.append('certification', c))
  }

  // Single JSON field (nested objects are unreliable via multipart bracket keys);
  // the backend replaces all license rows and re-derives stateOfLicensure from them.
  if (licenses) {
    fd.append('licenses', JSON.stringify(licenses))
  }

  // Full replace — an empty array clears the rows, so key on presence.
  if (offerings !== undefined) {
    fd.append('offerings', JSON.stringify(offerings))
  }

  if (boardCertifications !== undefined) {
    fd.append('boardCertifications', JSON.stringify(boardCertifications))
  }

  if (patientPopulation) {
    patientPopulation.forEach((p) => fd.append('patientPopulation', p))
  }

  if (uploadProfilePhoto) {
    fd.append('uploadProfilePhoto', uploadProfilePhoto)
  }

  if (uploadLicense) {
    fd.append('uploadLicense', uploadLicense)
  }

  if (uploadOfferingDocSupervising) {
    fd.append('uploadOfferingDoc_supervising', uploadOfferingDocSupervising)
  }

  if (uploadOfferingDocCollaborating) {
    fd.append('uploadOfferingDoc_collaborating', uploadOfferingDocCollaborating)
  }

  const { data } = await apiClient.put<ApiResponse<SupervisorProfileData>>(
    '/supervision/supervisor/profile',
    fd,
    { headers: { 'Content-Type': undefined } },
  )
  return data.data
}
