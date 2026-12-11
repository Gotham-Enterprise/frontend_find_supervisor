/**
 * Public supervisee profile — /browse-supervisees/[state]/[id]
 * e.g. /browse-supervisees/california/860e5631-838d-4446-8821-a6ff179d57cd
 *
 * Reached from the "View Profile" button on the /browse-supervisees cards.
 * Mirrors the public supervisor profile (/supervisors/[state]/[id]) but is
 * never indexed: supervisees are pre-licensed professionals looking for help,
 * so their profiles stay off search engines and out of the sitemap.
 *
 * Students who need a Preceptor are listed under /browse-preceptees; a student
 * opened here is permanently redirected to that directory.
 *
 * Data comes from the unauthenticated /supervision/supervisee/public-profile
 * endpoint — the name arrives masked and contact details are never included.
 */

import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect, redirect } from 'next/navigation'

import { Breadcrumb } from '@/components/seo/Breadcrumb'
import {
  SuperviseeProfileNotFound,
  SuperviseePublicProfile,
} from '@/components/seo/SuperviseePublicProfile'
import { fetchPublicSuperviseeById, isPublicPreceptee } from '@/lib/api/public-supervisees'
import { buildMetadata, SITE_NAME } from '@/lib/seo/config'
import {
  BROWSE_PRECEPTEES_PATH,
  BROWSE_SUPERVISEES_PATH,
  isUUID,
  isValidStateSlug,
  profileStateSlug,
  stateSlugToDisplayName,
  stateValueToSlug,
} from '@/lib/seo/routes'

const DIRECTORY = BROWSE_SUPERVISEES_PATH

interface Props {
  params: Promise<{ state: string; id: string }>
}

export const dynamicParams = true

// ---------------------------------------------------------------------------
// Metadata
// ---------------------------------------------------------------------------

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state: stateSlug, id } = await params

  if (!isValidStateSlug(stateSlug) || !isUUID(id)) {
    return { robots: { index: false, follow: true } }
  }

  const stateName = stateSlugToDisplayName(stateSlug)
  const supervisee = await fetchPublicSuperviseeById(id)
  const name = supervisee?.fullName ?? 'Supervisee'

  return buildMetadata({
    title: `${name} — Supervisee in ${stateName}`,
    description: `View ${name}'s supervision needs, credentials, and availability in ${stateName}. Sign up as a Supervisor to connect on ${SITE_NAME}.`,
    path: `${DIRECTORY}/${stateSlug}/${id}`,
    noIndex: true,
  })
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function SuperviseeProfilePage({ params }: Props) {
  const { state: stateSlug, id } = await params

  if (!isValidStateSlug(stateSlug) || !isUUID(id)) {
    notFound()
  }

  const stateName = stateSlugToDisplayName(stateSlug)
  const supervisee = await fetchPublicSuperviseeById(id)

  if (supervisee) {
    // Students have their own directory — keep one canonical URL per profile.
    if (isPublicPreceptee(supervisee)) {
      permanentRedirect(`${BROWSE_PRECEPTEES_PATH}/${stateSlug}/${id}`)
    }

    // Keep the URL state one they're listed under: a stale link, or a state they
    // since dropped from their supervision needs, moves to their current one.
    // Links from a state page always pass, since that page lists them there.
    const listedSlugs = supervisee.stateOfLicensure.map(stateValueToSlug)
    if (!listedSlugs.includes(stateSlug)) {
      const currentSlug = profileStateSlug(
        supervisee.state,
        supervisee.stateOfLicensure,
        supervisee.licensureState,
      )
      if (currentSlug && currentSlug !== stateSlug) {
        redirect(`${DIRECTORY}/${currentSlug}/${id}`)
      }
    }
  }

  const breadcrumbs = [
    { name: 'Home', href: '/' },
    { name: 'Browse Supervisees', href: DIRECTORY },
    { name: stateName, href: `${DIRECTORY}/${stateSlug}` },
    {
      name: supervisee?.fullName ?? 'Supervisee Profile',
      href: `${DIRECTORY}/${stateSlug}/${id}`,
    },
  ]

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Breadcrumb items={breadcrumbs} className="mb-6" />

      {supervisee ? (
        <SuperviseePublicProfile supervisee={supervisee} superviseeId={id} directory={DIRECTORY} />
      ) : (
        <SuperviseeProfileNotFound
          directory={DIRECTORY}
          stateSlug={stateSlug}
          stateName={stateName}
        />
      )}

      <div className="mt-10 border-t pt-8">
        <Link
          href={`${DIRECTORY}/${stateSlug}`}
          className="text-sm font-medium text-primary hover:underline"
        >
          ← Browse more Supervisees in {stateName}
        </Link>
      </div>
    </div>
  )
}
