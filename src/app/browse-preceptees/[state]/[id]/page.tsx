/**
 * Public preceptee profile — /browse-preceptees/[state]/[id]
 * e.g. /browse-preceptees/texas/860e5631-838d-4446-8821-a6ff179d57cd
 *
 * Reached from the "View Profile" button on the /browse-preceptees cards.
 * Mirrors the public supervisee profile but is never indexed: preceptees are
 * students looking for a placement, so their profiles stay off search engines
 * and out of the sitemap.
 *
 * A licensed supervisee opened here is permanently redirected to their
 * /browse-supervisees profile so each profile has one canonical URL.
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

const DIRECTORY = BROWSE_PRECEPTEES_PATH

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
  const preceptee = await fetchPublicSuperviseeById(id)
  const name = preceptee?.fullName ?? 'Preceptee'

  return buildMetadata({
    title: `${name} — Preceptee in ${stateName}`,
    description: `View ${name}'s program, rotation needs, and availability in ${stateName}. Sign up as a Preceptor to connect on ${SITE_NAME}.`,
    path: `${DIRECTORY}/${stateSlug}/${id}`,
    noIndex: true,
  })
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function PrecepteeProfilePage({ params }: Props) {
  const { state: stateSlug, id } = await params

  if (!isValidStateSlug(stateSlug) || !isUUID(id)) {
    notFound()
  }

  const stateName = stateSlugToDisplayName(stateSlug)
  const preceptee = await fetchPublicSuperviseeById(id)

  if (preceptee) {
    // Licensed supervisees live under /browse-supervisees — one canonical URL per profile.
    if (!isPublicPreceptee(preceptee)) {
      permanentRedirect(`${BROWSE_SUPERVISEES_PATH}/${stateSlug}/${id}`)
    }

    // Keep the URL state one they're listed under: a stale link, or a state they
    // since dropped from their placement needs, moves to their current one.
    // Links from a state page always pass, since that page lists them there.
    const listedSlugs = preceptee.stateOfLicensure.map(stateValueToSlug)
    if (!listedSlugs.includes(stateSlug)) {
      const currentSlug = profileStateSlug(
        preceptee.state,
        preceptee.stateOfLicensure,
        preceptee.licensureState,
      )
      if (currentSlug && currentSlug !== stateSlug) {
        redirect(`${DIRECTORY}/${currentSlug}/${id}`)
      }
    }
  }

  const breadcrumbs = [
    { name: 'Home', href: '/' },
    { name: 'Browse Preceptees', href: DIRECTORY },
    { name: stateName, href: `${DIRECTORY}/${stateSlug}` },
    {
      name: preceptee?.fullName ?? 'Preceptee Profile',
      href: `${DIRECTORY}/${stateSlug}/${id}`,
    },
  ]

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Breadcrumb items={breadcrumbs} className="mb-6" />

      {preceptee ? (
        <SuperviseePublicProfile supervisee={preceptee} superviseeId={id} directory={DIRECTORY} />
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
          ← Browse more Preceptees in {stateName}
        </Link>
      </div>
    </div>
  )
}
