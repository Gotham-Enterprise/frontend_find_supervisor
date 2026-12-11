import Link from 'next/link'

import { getAvatarColor } from '@/components/SearchSupervisee/helpers'
import type { PublicSuperviseeSummary } from '@/lib/api/public-supervisees'
import { isPublicPreceptee, publicSuperviseeProfilePath } from '@/lib/api/public-supervisees'
import {
  formatCredentialWithState,
  formatDateOnly,
  formatHowSoonLooking,
  formatSupervisionFormat,
} from '@/lib/utils/profile-formatters'
import { supervisionTypeDisplayLabel } from '@/lib/utils/supervisee-eligibility'

interface SuperviseeCardProps {
  supervisee: PublicSuperviseeSummary
  /** Position in the results grid — drives the initials avatar color. */
  index: number
  /**
   * State of the page the card is on (e.g. "california"). When omitted, the
   * profile link uses profileStateSlug: of the states they need supervision
   * in, their license state, else their home state, else the first one.
   */
  stateSlug?: string
}

/**
 * Lightweight supervisee card for the public /browse-supervisees and
 * /browse-preceptees pages; links to the public profile at
 * /[directory]/[state]/[id], where the directory follows the supervisee
 * (students who need a Preceptor live under /browse-preceptees).
 * Server Component — no auth dependencies. `fullName` arrives already masked
 * server-side ("Maria S"), so it is rendered as-is with no client re-masking.
 */
export function SuperviseeCard({ supervisee, index, stateSlug }: SuperviseeCardProps) {
  const isPreceptee = isPublicPreceptee(supervisee)
  // No recognizable state means no profile URL — fall back to the signup CTA.
  const profileHref = publicSuperviseeProfilePath(supervisee, stateSlug)
  const signupHref = isPreceptee ? '/signup?type=preceptor' : '/signup?type=supervisor'
  const format = supervisee.preferredFormat
    ? formatSupervisionFormat(supervisee.preferredFormat)
    : ''
  const timeline = formatHowSoonLooking(supervisee.howSoonLooking, undefined, {
    compact: true,
    emptyFallback: '',
  })
  const supervisionStates = supervisee.stateOfLicensure.join(', ')
  // Same display override as the profile page, so "Mental Health Counselors"
  // reads "Mental Health Counselor Supervisor" here too.
  const supervisorNeeded = supervisee.typeOfSupervisorNeeded
    .filter(Boolean)
    .map(supervisionTypeDisplayLabel)
    .join(', ')
  // Students: the preceptor profession their program allows ("Dentist"), falling
  // back to the generic "Preceptor" need.
  const preceptorNeeded = supervisee.preferredSupervisorOccupation || supervisorNeeded
  // Quick-scan card: credential only — occupation, specialty, budget and the
  // ideal-supervisor text live on the profile page. Students have no credential
  // yet, so their program (e.g. "Dental Hygiene Student") takes that line.
  const credential = isPreceptee
    ? supervisee.degreeProgram || supervisee.occupation
    : supervisee.title
      ? formatCredentialWithState(supervisee.title, supervisee.licensureState)
      : supervisee.occupation
  const rotationStart = supervisee.rotationStartDate
    ? formatDateOnly(supervisee.rotationStartDate)
    : ''
  const tags = isPreceptee
    ? [
        format,
        supervisionStates && `Seeking placement in ${supervisionStates}`,
        rotationStart ? `Rotation starts ${rotationStart}` : timeline,
      ].filter(Boolean)
    : [format, supervisionStates && `Seeking supervision in ${supervisionStates}`, timeline].filter(
        Boolean,
      )

  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-5 transition-shadow hover:shadow-md">
      {/* Avatar + name */}
      <div className="flex items-center gap-3">
        {supervisee.profilePhotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={supervisee.profilePhotoUrl}
            alt={`${supervisee.fullName} profile photo`}
            className="size-14 shrink-0 rounded-full object-cover"
            loading="lazy"
          />
        ) : (
          <div
            className={`flex size-14 shrink-0 items-center justify-center rounded-full text-lg font-semibold text-white ${getAvatarColor(index)}`}
            aria-hidden="true"
          >
            {initials(supervisee.fullName)}
          </div>
        )}
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-foreground">{supervisee.fullName}</h3>
          {credential && <p className="truncate text-sm text-muted-foreground">{credential}</p>}
          {isPreceptee && supervisee.schoolName && (
            <p className="truncate text-sm text-muted-foreground">{supervisee.schoolName}</p>
          )}
          {supervisee.location && (
            <p className="text-sm text-muted-foreground">{supervisee.location}</p>
          )}
        </div>
      </div>

      {isPreceptee
        ? preceptorNeeded && (
            <p className="text-sm">
              <span className="font-medium text-foreground">Preceptor Needed: </span>
              <span className="text-muted-foreground">{preceptorNeeded}</span>
            </p>
          )
        : supervisorNeeded && (
            <p className="text-sm">
              <span className="font-medium text-foreground">Supervisor Needed: </span>
              <span className="text-muted-foreground">{supervisorNeeded}</span>
            </p>
          )}

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* CTA */}
      <Link
        href={profileHref ?? signupHref}
        className="mt-auto inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
      >
        {profileHref ? 'View Profile' : 'Sign up to connect'}
      </Link>
    </article>
  )
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}
