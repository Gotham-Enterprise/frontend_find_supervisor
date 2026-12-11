/**
 * Public preceptees browse page — /browse-preceptees
 *
 * The guest-facing counterpart of /preceptors: licensed clinicians who could
 * host a student can browse Preceptees (students who must complete clinical or
 * field hours to graduate) looking for a rotation, then sign up as a Preceptor
 * to connect. Names arrive already masked server-side ("Maria S").
 *
 * Filters are driven by URL query params so results are shareable and
 * server-rendered on every navigation:
 *   /browse-preceptees?state=TX&format=in-person&q=pediatric
 */

import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'

import { FaqSection } from '@/components/seo/FaqSection'
import { JsonLd } from '@/components/seo/JsonLd'
import { PublicResultsCta } from '@/components/seo/PublicResultsCta'
import { PublicSuperviseeFilters } from '@/components/seo/PublicSuperviseeFilters'
import { SuperviseeCard } from '@/components/seo/SuperviseeCard'
import { fetchPublicSupervisees } from '@/lib/api/public-supervisees'
import { buildMetadata, SITE_NAME } from '@/lib/seo/config'
import { getPrecepteeIndexFaqs } from '@/lib/seo/faq-data'
import { generateOrganizationJsonLd, generateWebSiteJsonLd } from '@/lib/seo/jsonld'
import {
  BROWSE_PRECEPTEES_PATH,
  stateAbbreviationToDisplayName,
  stateAbbreviationToSlug,
  stateSlugToDisplayName,
  TOP_STATE_SLUGS,
  US_STATES,
} from '@/lib/seo/routes'

// ---------------------------------------------------------------------------
// Metadata
// ---------------------------------------------------------------------------

export const metadata: Metadata = buildMetadata({
  title: 'Find Preceptees Seeking a Clinical Rotation',
  description: `Browse NP, PA, PT, PTA, dental hygiene, dental assisting, COTA, SLP, and pharmacy students looking for a Preceptor to complete their clinical or field hours. Filter Preceptees by state and rotation format, then sign up as a Preceptor to connect.`,
  path: BROWSE_PRECEPTEES_PATH,
})

// ---------------------------------------------------------------------------
// Format param → backend value
// ---------------------------------------------------------------------------

const FORMAT_PARAM_MAP: Record<string, string> = {
  virtual: 'VIRTUAL',
  'in-person': 'IN_PERSON',
  hybrid: 'HYBRID',
}

const PUBLIC_RESULTS_LIMIT = 21

const OTHER_STATE_SLUGS = Object.keys(US_STATES)
  .filter((s) => !TOP_STATE_SLUGS.includes(s))
  .sort()

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

interface PageProps {
  searchParams: Promise<{ state?: string; format?: string; q?: string }>
}

export default async function BrowsePrecepteesPage({ searchParams }: PageProps) {
  const { state: rawState, format: rawFormat, q } = await searchParams

  // Unknown state codes are ignored rather than echoed into the heading/filter
  // chip (?state=ZZ must not render a "ZZ" filter) — same policy as unknown
  // format params.
  const state = rawState && stateAbbreviationToSlug(rawState) ? rawState.toUpperCase() : undefined
  const format =
    rawFormat && FORMAT_PARAM_MAP[rawFormat.toLowerCase()] ? rawFormat.toLowerCase() : undefined
  const preferredFormat = format ? FORMAT_PARAM_MAP[format] : ''
  const hasFilters = Boolean(state || format || q)

  // Fetch results (always — even without filters, show a default listing).
  // needType=preceptee keeps licensed supervisees out of this directory.
  const { supervisees: preceptees, meta } = await fetchPublicSupervisees({
    state: state ?? undefined,
    stateFullName: state ? stateAbbreviationToDisplayName(state) : undefined,
    preferredFormat: preferredFormat || undefined,
    keywords: q ?? undefined,
    needType: 'preceptee',
    limit: PUBLIC_RESULTS_LIMIT,
  })

  const initialFilters = {
    q: q ?? '',
    state: state ?? '',
    format: format ?? '',
  }

  return (
    <>
      <JsonLd data={[generateWebSiteJsonLd(), generateOrganizationJsonLd()]} />

      {/* Sticky filter bar — client component */}
      <Suspense>
        <PublicSuperviseeFilters initialValues={initialFilters} basePath={BROWSE_PRECEPTEES_PATH} />
      </Suspense>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {/* Hero (only show when no active filters) */}
        {!hasFilters && (
          <header className="mb-10 text-center">
            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              Find Preceptees Looking for a Clinical Rotation
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
              Browse NP, PA, PT, PTA, dental, COTA, SLP, and pharmacy students who need a Preceptor
              to complete the clinical or field hours their program requires. Filter by state and
              rotation format.
            </p>
            <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Link
                href="/signup?type=preceptor"
                className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-8 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Create Preceptor Account
              </Link>
              <Link
                href="/login"
                className="inline-flex h-11 items-center justify-center rounded-md border border-input bg-background px-8 text-sm font-medium transition-colors hover:bg-accent"
              >
                Sign In
              </Link>
            </div>
          </header>
        )}

        {/* Filtered heading */}
        {hasFilters && (
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-foreground">
              {buildFilteredHeading({ state, format })}
            </h1>
            {meta.totalCount > 0 && (
              <p className="mt-1 text-sm text-muted-foreground">
                {meta.totalCount} result{meta.totalCount !== 1 ? 's' : ''} found
              </p>
            )}
          </div>
        )}

        {/* Results */}
        <section aria-labelledby="results-heading">
          {!hasFilters && (
            <h2 id="results-heading" className="mb-4 text-xl font-semibold text-foreground">
              Preceptees Looking Now
            </h2>
          )}
          {preceptees.length === 0 ? (
            <NoResultsState hasFilters={hasFilters} />
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {preceptees.map((preceptee, index) => (
                  <SuperviseeCard key={preceptee.id} supervisee={preceptee} index={index} />
                ))}
              </div>

              {/* Always-on sign-up CTA — the registration funnel for visiting Preceptors */}
              <PublicResultsCta
                role="preceptee"
                totalCount={meta.totalCount}
                shownCount={preceptees.length}
              />
            </>
          )}
        </section>

        {/* Browse by state */}
        <section aria-labelledby="states-heading" className="mt-16">
          <h2 id="states-heading" className="mb-6 text-2xl font-bold text-foreground">
            Browse Preceptees by State
          </h2>

          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Popular States
          </h3>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {TOP_STATE_SLUGS.map((slug) => (
              <StateLink key={slug} slug={slug} />
            ))}
          </div>

          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            All Other States
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {OTHER_STATE_SLUGS.map((slug) => (
              <StateLink key={slug} slug={slug} />
            ))}
          </div>
        </section>

        {/* Why use us */}
        <section aria-labelledby="why-heading" className="mt-16 rounded-2xl bg-muted/40 p-8">
          <h2 id="why-heading" className="mb-6 text-2xl font-bold text-foreground">
            Why Find Preceptees on {SITE_NAME}?
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_FEATURES.map((f) => (
              <div key={f.title}>
                <p className="font-semibold text-foreground">{f.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        <FaqSection
          faqs={getPrecepteeIndexFaqs()}
          heading="Frequently Asked Questions About Preceptees"
        />
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildFilteredHeading({ state, format }: { state?: string; format?: string }): string {
  const stateLabel = state ? stateAbbreviationToDisplayName(state) : null
  const formatLabel = format ? format.charAt(0).toUpperCase() + format.slice(1) : null

  const parts: string[] = ['Preceptees']
  if (stateLabel) parts.push(`in ${stateLabel}`)
  if (formatLabel) parts.push(`(${formatLabel})`)

  return parts.join(' ')
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function StateLink({ slug }: { slug: string }) {
  return (
    <Link
      href={`${BROWSE_PRECEPTEES_PATH}/${slug}`}
      className="flex items-center justify-between rounded-lg border bg-card px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary"
    >
      <span>Preceptees in {stateSlugToDisplayName(slug)}</span>
      <span aria-hidden="true" className="text-muted-foreground">
        →
      </span>
    </Link>
  )
}

function NoResultsState({ hasFilters }: { hasFilters: boolean }) {
  return (
    <div className="rounded-xl border border-dashed py-16 text-center">
      <p className="font-medium text-foreground">
        {hasFilters ? 'No Preceptees match your filters.' : 'No Preceptees found.'}
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        {hasFilters
          ? 'Try broadening your search. Remove a filter or change the state.'
          : 'New Preceptees join regularly. Check back soon.'}
      </p>
      <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        <Link
          href={BROWSE_PRECEPTEES_PATH}
          className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          {hasFilters ? 'Clear all filters' : 'Browse all Preceptees'}
        </Link>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Static content
// ---------------------------------------------------------------------------

const WHY_FEATURES = [
  {
    title: 'Students Actively Looking',
    body: 'Every listed Preceptee needs a clinical placement right now, with their program, rotation window, and required hours up front.',
  },
  {
    title: 'Matched to Your Profession',
    body: 'Students only see Preceptors in the professions their program allows, so every request you receive fits your license.',
  },
  {
    title: 'Filter by State & Format',
    body: 'Find students looking in the states where you practice, whether their rotation is in-person, hybrid, or virtual.',
  },
  {
    title: 'Best Matches for Your Profile',
    body: 'After signing up, results are ranked against your profession, specialty, and states so the best-fit students come first.',
  },
  {
    title: 'Direct Messaging',
    body: 'Message students directly after connecting to discuss their rotation goals, hours, and schedule.',
  },
  {
    title: 'Simple, Managed Preceptorships',
    body: 'Rotation requests and preceptorship agreements are handled on the platform once you match.',
  },
]
