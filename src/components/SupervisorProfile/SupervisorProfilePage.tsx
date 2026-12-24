'use client'

import { AlertCircle, ArrowLeftIcon } from 'lucide-react'
import Link from 'next/link'
import { type ReadonlyURLSearchParams, useRouter, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'

import { buttonVariants } from '@/components/ui/button'
import {
  useAvailabilityOptions,
  useCertificateOptions,
  usePatientPopulationOptions,
  useStatesOptions,
} from '@/lib/hooks'
import { useSupervisor } from '@/lib/hooks/useSupervisor'
import { cn } from '@/lib/utils'
import { getDisplayCertifications } from '@/lib/utils/certifications'
import { resolveOptionLabels } from '@/lib/utils/profile-formatters'
import { MEDICAL_DIRECTOR_TYPE_NAME } from '@/lib/utils/supervisee-eligibility'

import { type HireContext } from './HireSupervisorModal'
import { SupervisorProfileAbout } from './SupervisorProfileAbout'
import { SupervisorProfileCheckList } from './SupervisorProfileCheckList'
import { SupervisorProfileConsultation } from './SupervisorProfileConsultation'
import { SupervisorProfileContact } from './SupervisorProfileContact'
import { SupervisorProfileHero } from './SupervisorProfileHero'
import { SupervisorProfilePastClients } from './SupervisorProfilePastClients'
import { SupervisorProfilePractice } from './SupervisorProfilePractice'
import { SupervisorProfileProfessional } from './SupervisorProfileProfessional'
import { SupervisorProfileReviews } from './SupervisorProfileReviews'
import { SupervisorProfileSkeleton } from './SupervisorProfileSkeleton'

export type SupervisorProfileBasePath =
  | '/find-supervisors'
  | '/find-medical-directors'
  | '/find-preceptors'

interface SupervisorProfilePageProps {
  supervisorId: string
  /** Which find page this detail route belongs to (drives the back link + guard). */
  basePath?: SupervisorProfileBasePath
}

const BACK_LINK_CONFIG: Record<string, { href: string; label: string }> = {
  dashboard: { href: '/dashboard', label: 'Back to Dashboard' },
  'hired-supervisors': { href: '/hired-supervisors', label: 'Back to Hired Supervisors' },
  'hired-medical-directors': {
    href: '/hired-medical-directors',
    label: 'Back to Hired Medical Directors',
  },
  'hired-preceptors': { href: '/hired-preceptors', label: 'Back to Hired Preceptors' },
  'received-connections': { href: '/connections/received', label: 'Back to Connection Requests' },
}

const DEFAULT_BACK_BY_BASE: Record<SupervisorProfileBasePath, { href: string; label: string }> = {
  '/find-supervisors': { href: '/find-supervisors', label: 'Back to Find Supervisors' },
  '/find-medical-directors': {
    href: '/find-medical-directors',
    label: 'Back to Find Medical Directors',
  },
  '/find-preceptors': { href: '/find-preceptors', label: 'Back to Find Preceptors' },
}

function buildFindBackLink(
  searchParams: URLSearchParams | ReadonlyURLSearchParams,
  base: { href: string; label: string },
) {
  const params = new URLSearchParams(searchParams.toString())
  params.delete('from')
  const query = params.toString()
  return query ? { ...base, href: `${base.href}?${query}` } : base
}

export function SupervisorProfilePage({
  supervisorId,
  basePath = '/find-supervisors',
}: SupervisorProfilePageProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const from = searchParams.get('from') ?? ''
  // The find-page search state (filters/keyword/page) is carried on this
  // page's URL by SupervisorCard — pass it back so the search page restores it.
  const backLink =
    BACK_LINK_CONFIG[from] ?? buildFindBackLink(searchParams, DEFAULT_BACK_BY_BASE[basePath])

  const { data: profile, isLoading, isError } = useSupervisor(supervisorId)

  // The MD detail route only serves Medical Directors. (The reverse is allowed:
  // an offering-MD opened from /find-supervisors stays on that route so the
  // viewer's back link keeps working.)
  useEffect(() => {
    if (
      basePath === '/find-medical-directors' &&
      profile &&
      profile.supervisorType !== MEDICAL_DIRECTOR_TYPE_NAME
    ) {
      const query = searchParams.toString()
      router.replace(`/find-supervisors/${supervisorId}${query ? `?${query}` : ''}`)
    }
  }, [basePath, profile, supervisorId, searchParams, router])
  const { data: certificationOptions = [] } = useCertificateOptions()
  const { data: patientPopulationOptions = [] } = usePatientPopulationOptions()
  const { data: stateOptions = [] } = useStatesOptions()
  const { data: availabilityOptions = [] } = useAvailabilityOptions()

  // Which role the hire CTA targets: the page the supervisee came from decides
  // (an offering-MD reached via /find-supervisors is hired "as Supervisor").
  // A plain Medical Director with no offerings can only be hired as one,
  // whichever route showed the profile.
  const isPlainMedicalDirector =
    profile?.supervisorType === MEDICAL_DIRECTOR_TYPE_NAME && !profile?.offerings?.length
  const hireContext: HireContext =
    basePath === '/find-medical-directors' || isPlainMedicalDirector
      ? 'medical-director'
      : 'supervisor'

  if (isLoading) {
    return <SupervisorProfileSkeleton />
  }

  if (isError || !profile) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-2xl border border-dashed py-20 text-center">
        <AlertCircle className="mb-3 size-10 text-muted-foreground/50" />
        <p className="font-medium text-foreground">Supervisor not found</p>
        <p className="mt-1 text-sm text-muted-foreground">
          This profile may not exist or is unavailable.
        </p>
        <Link
          href={backLink.href}
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-5')}
        >
          <ArrowLeftIcon className="mr-1.5 size-4" />
          {backLink.label}
        </Link>
      </div>
    )
  }

  const focusAreaLabels = resolveOptionLabels(
    profile.patientPopulation ?? [],
    patientPopulationOptions,
  )
  const approachLabels = resolveOptionLabels(
    getDisplayCertifications(profile.certification),
    certificationOptions,
  )

  return (
    /* Bleed white to the full shell content area — overrides the shell's bg-background */
    <div className="min-h-full bg-white px-6 pt-6 pb-12">
      <div className="mx-auto max-w-4xl">
        {/* Back navigation */}
        <Link
          href={backLink.href}
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeftIcon className="size-4" />
          {backLink.label}
        </Link>

        <SupervisorProfileHero
          profile={profile}
          supervisorId={supervisorId}
          hireContext={hireContext}
        />
        <SupervisorProfileContact profile={profile} />
        <SupervisorProfileAbout profile={profile} />

        {focusAreaLabels.length > 0 && (
          <SupervisorProfileCheckList title="Areas of Supervision Focus" items={focusAreaLabels} />
        )}

        {approachLabels.length > 0 && (
          <SupervisorProfileCheckList
            title="Supervision & Practice Approaches"
            items={approachLabels}
          />
        )}

        <SupervisorProfileProfessional
          profile={profile}
          certificationOptions={certificationOptions}
          patientPopulationOptions={patientPopulationOptions}
          stateOptions={stateOptions}
        />

        <SupervisorProfileConsultation profile={profile} />

        <SupervisorProfilePractice profile={profile} availabilityOptions={availabilityOptions} />

        <SupervisorProfilePastClients supervisorId={supervisorId} />
        <SupervisorProfileReviews supervisorId={supervisorId} />
      </div>
    </div>
  )
}
