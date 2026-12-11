/**
 * pSEO state landing page — /browse-preceptees/[state]
 * e.g. /browse-preceptees/texas → "Preceptees in Texas"
 *
 * Targets keywords like:
 *   - "NP students looking for preceptors in Texas"
 *   - "dental hygiene student clinical rotation California"
 *   - "PA student needs preceptor Florida"
 *
 * Fully public Server Component. Data comes from the unauthenticated
 * /supervision/supervisee/public-search endpoint with needType=preceptee
 * (names arrive masked).
 */

import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Breadcrumb } from '@/components/seo/Breadcrumb'
import { FaqSection } from '@/components/seo/FaqSection'
import { PublicResultsCta } from '@/components/seo/PublicResultsCta'
import { SuperviseeCard } from '@/components/seo/SuperviseeCard'
import { fetchPublicSupervisees } from '@/lib/api/public-supervisees'
import { buildMetadata, SITE_NAME } from '@/lib/seo/config'
import { getPrecepteeStateFaqs } from '@/lib/seo/faq-data'
import {
  BROWSE_PRECEPTEES_PATH,
  isValidStateSlug,
  stateSlugToAbbreviation,
  stateSlugToDisplayName,
  US_STATES,
} from '@/lib/seo/routes'

/** Controls whether the page is indexed based on preceptee count. */
const MIN_PRECEPTEES_TO_INDEX = 3

const PUBLIC_RESULTS_LIMIT = 12

interface Props {
  params: Promise<{ state: string }>
}

// ---------------------------------------------------------------------------
// Static params (generates routes for all US states at build time)
// ---------------------------------------------------------------------------

export const dynamicParams = true

export function generateStaticParams() {
  return Object.keys(US_STATES).map((state) => ({ state }))
}

// ---------------------------------------------------------------------------
// Metadata
// ---------------------------------------------------------------------------

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state: stateSlug } = await params

  if (!isValidStateSlug(stateSlug)) {
    return { robots: { index: false, follow: true } }
  }

  const stateName = stateSlugToDisplayName(stateSlug)
  const stateAbbreviation = stateSlugToAbbreviation(stateSlug) ?? stateSlug.toUpperCase()

  // Check preceptee count to decide indexability — avoids thin-page indexing mismatch
  const { supervisees: preceptees } = await fetchPublicSupervisees({
    state: stateAbbreviation,
    stateFullName: stateName,
    needType: 'preceptee',
    limit: MIN_PRECEPTEES_TO_INDEX,
  })

  // Thin pages keep their real title/description but stay out of the index.
  return buildMetadata({
    noIndex: preceptees.length < MIN_PRECEPTEES_TO_INDEX,
    title: `Preceptees in ${stateName} Seeking a Clinical Rotation`,
    description: `Browse NP, PA, PT, dental, COTA, SLP, and pharmacy students looking for a Preceptor in ${stateName} to complete their clinical or field hours. Sign up as a Preceptor to connect on ${SITE_NAME}.`,
    path: `${BROWSE_PRECEPTEES_PATH}/${stateSlug}`,
  })
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function StatePrecepteesPage({ params }: Props) {
  const { state: stateSlug } = await params

  if (!isValidStateSlug(stateSlug)) {
    notFound()
  }

  const stateName = stateSlugToDisplayName(stateSlug)
  const stateAbbreviation = stateSlugToAbbreviation(stateSlug) ?? stateSlug.toUpperCase()

  const { supervisees: preceptees, meta } = await fetchPublicSupervisees({
    state: stateAbbreviation,
    stateFullName: stateName,
    needType: 'preceptee',
    limit: PUBLIC_RESULTS_LIMIT,
  })

  const otherStateSlugs = Object.keys(US_STATES)
    .filter((slug) => slug !== stateSlug)
    .sort()

  const breadcrumbs = [
    { name: 'Home', href: '/' },
    { name: 'Browse Preceptees', href: BROWSE_PRECEPTEES_PATH },
    { name: stateName, href: `${BROWSE_PRECEPTEES_PATH}/${stateSlug}` },
  ]

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Breadcrumb items={breadcrumbs} className="mb-6" />

        {/* Page header */}
        <header className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Preceptees in {stateName}
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
            Browse NP, PA, PT, dental, COTA, SLP, and pharmacy students looking for a Preceptor in{' '}
            {stateName} to complete the clinical or field hours their program requires. Sign up as a
            Preceptor to connect with them directly.
          </p>
          {meta.totalCount > 0 && (
            <p className="mt-2 text-sm text-muted-foreground">
              {meta.totalCount} Preceptee{meta.totalCount !== 1 ? 's' : ''} looking in {stateName}
            </p>
          )}
        </header>

        {/* Results */}
        {preceptees.length === 0 ? (
          <div className="rounded-xl border border-dashed py-16 text-center">
            <p className="font-medium text-foreground">
              No Preceptees are currently looking in {stateName}.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              New Preceptees join regularly. Check back soon or browse all Preceptees.
            </p>
            <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Link
                href={BROWSE_PRECEPTEES_PATH}
                className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Browse all Preceptees
              </Link>
            </div>
          </div>
        ) : (
          <>
            <section aria-labelledby="preceptees-heading">
              <h2 id="preceptees-heading" className="sr-only">
                Preceptees in {stateName}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {preceptees.map((preceptee, index) => (
                  <SuperviseeCard
                    key={preceptee.id}
                    supervisee={preceptee}
                    index={index}
                    stateSlug={stateSlug}
                  />
                ))}
              </div>
            </section>

            <PublicResultsCta
              role="preceptee"
              totalCount={meta.totalCount}
              shownCount={preceptees.length}
              context={`in ${stateName}`}
            />
          </>
        )}

        {/* FAQ */}
        <FaqSection
          faqs={getPrecepteeStateFaqs(stateName)}
          heading={`${stateName} Preceptee FAQs`}
        />

        {/* Browse other states */}
        <section aria-labelledby="other-states-heading" className="mt-12">
          <h2 id="other-states-heading" className="mb-4 text-xl font-bold text-foreground">
            Browse Preceptees in Other States
          </h2>
          <div className="grid gap-2 sm:grid-cols-3 md:grid-cols-4">
            {otherStateSlugs.map((slug) => (
              <Link
                key={slug}
                href={`${BROWSE_PRECEPTEES_PATH}/${slug}`}
                className="text-sm text-muted-foreground transition-colors hover:text-primary"
              >
                Preceptees in {stateSlugToDisplayName(slug)}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
