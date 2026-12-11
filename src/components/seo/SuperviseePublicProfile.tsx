import Link from 'next/link'

import type { PublicSuperviseeProfile } from '@/lib/api/public-supervisees'
import {
  BROWSE_PRECEPTEES_PATH,
  BROWSE_SUPERVISEES_PATH,
  type PublicSuperviseeDirectoryPath,
  stateAbbreviationToDisplayName,
} from '@/lib/seo/routes'
import { formatPublicIdentity } from '@/lib/utils/identity-display'
import {
  formatAvailability,
  formatBudgetRange,
  formatCredentialWithState,
  formatDateOnly,
  formatHowSoonLooking,
  formatSupervisionFormat,
  formatSupervisionHoursNeeded,
} from '@/lib/utils/profile-formatters'
import {
  isMedicalDirectorType,
  supervisionTypeDisplayLabel,
} from '@/lib/utils/supervisee-eligibility'

// ---------------------------------------------------------------------------
// Directory copy
// ---------------------------------------------------------------------------

export const SUPERVISEE_DIRECTORY_COPY: Record<
  PublicSuperviseeDirectoryPath,
  {
    /** "Supervisee" | "Preceptee" */
    noun: string
    nounPlural: string
    /** Who the visitor signs up as to contact them. */
    viewerNoun: string
    browseLabel: string
    signupHref: string
    statusBadge: string
    seekingInLabel: (count: number) => string
    lookingForHeading: string
  }
> = {
  [BROWSE_SUPERVISEES_PATH]: {
    noun: 'Supervisee',
    nounPlural: 'Supervisees',
    viewerNoun: 'Supervisor',
    browseLabel: 'Browse Supervisees',
    signupHref: '/signup?type=supervisor',
    statusBadge: 'Seeking supervision',
    seekingInLabel: (count) => `Seeking supervision in ${count} state${count > 1 ? 's' : ''}`,
    lookingForHeading: 'Looking For in a Supervisor',
  },
  [BROWSE_PRECEPTEES_PATH]: {
    noun: 'Preceptee',
    nounPlural: 'Preceptees',
    viewerNoun: 'Preceptor',
    browseLabel: 'Browse Preceptees',
    signupHref: '/signup?type=preceptor',
    statusBadge: 'Seeking clinical placement',
    seekingInLabel: (count) => `Seeking placement in ${count} state${count > 1 ? 's' : ''}`,
    lookingForHeading: 'Looking For in a Preceptor',
  },
}

// ---------------------------------------------------------------------------
// Profile card
// ---------------------------------------------------------------------------

interface SuperviseePublicProfileProps {
  supervisee: PublicSuperviseeProfile
  superviseeId: string
  /** Directory the profile is rendered under; drives labels and the signup CTA. */
  directory: PublicSuperviseeDirectoryPath
}

/**
 * Shared public profile card for /browse-supervisees/[state]/[id] and
 * /browse-preceptees/[state]/[id]. Students (preceptees) show their program,
 * school, and rotation details in place of a credential; licensed supervisees
 * keep the credential, hours-needed, and Medical Director sections.
 * Server Component — the endpoint already masked the name and stripped contact
 * details plus any identity blocks the supervisee kept private.
 */
export function SuperviseePublicProfile({
  supervisee,
  superviseeId,
  directory,
}: SuperviseePublicProfileProps) {
  const copy = SUPERVISEE_DIRECTORY_COPY[directory]
  const isPreceptee = directory === BROWSE_PRECEPTEES_PATH

  const format = supervisee.preferredFormat
    ? formatSupervisionFormat(supervisee.preferredFormat)
    : ''
  // e.g. "PhD (CT)" — the state their own credential is held in. Students have
  // no credential yet, so their degree program takes the tag instead.
  const credential = isPreceptee
    ? supervisee.degreeProgram
    : supervisee.title
      ? formatCredentialWithState(supervisee.title, supervisee.licensureState)
      : ''
  const tags = [credential, format].filter(Boolean)
  const { pronouns, genderIdentity, languages } = formatPublicIdentity(supervisee)

  const neededTypes = supervisee.typeOfSupervisorNeeded.filter(Boolean)
  const hasMdNeed = !isPreceptee && neededTypes.some((name) => isMedicalDirectorType({ name }))
  const hasNonMdNeed = neededTypes.some((name) => !isMedicalDirectorType({ name }))
  const supervisorNeeded = neededTypes.map(supervisionTypeDisplayLabel).join(', ')
  // Students: the preceptor profession their program allows ("Dentist").
  const preceptorNeeded = supervisee.preferredSupervisorOccupation || supervisorNeeded

  const hoursNeeded = isPreceptee
    ? ''
    : formatSupervisionHoursNeeded(supervisee.supervisionHoursNeeded)
  const timeline = formatHowSoonLooking(supervisee.howSoonLooking, supervisee.lookingDate, {
    emptyFallback: '',
  })
  // Same rule as the browse card: MD-only supervisees carry 0/0 budget defaults
  // with no budget type, so only show a budget when a type was actually chosen.
  const budget =
    supervisee.budgetRangeType &&
    (supervisee.budgetRangeStart != null || supervisee.budgetRangeEnd != null)
      ? formatBudgetRange(
          supervisee.budgetRangeStart,
          supervisee.budgetRangeEnd,
          supervisee.budgetRangeType,
        )
      : ''

  const mdTimeline = formatHowSoonLooking(supervisee.mdHowSoonLooking, supervisee.mdLookingDate, {
    emptyFallback: '',
  })
  const mdBudget =
    supervisee.mdMonthlyBudget != null && supervisee.mdMonthlyBudget > 0
      ? `$${supervisee.mdMonthlyBudget}/month`
      : ''
  const showMdNeed =
    hasMdNeed &&
    Boolean(
      mdBudget || mdTimeline || supervisee.mdPreferredOccupation || supervisee.mdPreferredSpecialty,
    )

  // MD-only signups copy the ideal-supervisor text into mdIdealDescription — skip the duplicate.
  const mdIdealDescription =
    !isPreceptee &&
    supervisee.mdIdealDescription &&
    supervisee.mdIdealDescription !== supervisee.idealSupervisor
      ? supervisee.mdIdealDescription
      : ''

  // Student rotation details (dates are calendar dates → format as-is, no TZ shift).
  const expectedGraduation = supervisee.expectedGraduation
    ? formatDateOnly(supervisee.expectedGraduation)
    : ''
  const rotationWindow = [supervisee.rotationStartDate, supervisee.rotationEndDate]
    .map((value) => (value ? formatDateOnly(value) : ''))
    .filter(Boolean)
    .join(' to ')
  const clinicalHours =
    supervisee.clinicalHoursRequired != null && supervisee.clinicalHoursRequired > 0
      ? `${supervisee.clinicalHoursRequired.toLocaleString('en-US')} hours`
      : ''

  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      {/* Hero */}
      <div className="flex flex-col gap-5 border-b p-6 sm:flex-row sm:items-start">
        {supervisee.profilePhotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={supervisee.profilePhotoUrl}
            alt={`${supervisee.fullName} profile photo`}
            className="size-20 shrink-0 rounded-full object-cover"
          />
        ) : (
          <div
            className="flex size-20 shrink-0 items-center justify-center rounded-full bg-[#E2F0E8] text-2xl font-semibold text-[#006D36]"
            aria-hidden="true"
          >
            {initials(supervisee.fullName)}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-foreground">
            {supervisee.fullName}
            {pronouns && (
              <span className="ml-2 text-base font-normal text-muted-foreground">({pronouns})</span>
            )}
          </h1>
          {isPreceptee && supervisee.schoolName && (
            <p className="mt-0.5 text-sm text-muted-foreground">{supervisee.schoolName}</p>
          )}
          {supervisee.location && (
            <p className="mt-0.5 text-sm text-muted-foreground">{supervisee.location}</p>
          )}

          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700 ring-1 ring-green-200">
              {copy.statusBadge}
            </span>
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Details grid */}
      <div className="grid gap-4 p-6 sm:grid-cols-2">
        {isPreceptee ? (
          <>
            {supervisee.schoolName && (
              <ProfileDetail label="School / University" value={supervisee.schoolName} />
            )}
            {supervisee.degreeProgram && (
              <ProfileDetail label="Degree Program" value={supervisee.degreeProgram} />
            )}
            {supervisee.occupation && (
              <ProfileDetail label="Program / Discipline" value={supervisee.occupation} />
            )}
            {supervisee.specialty && (
              <ProfileDetail label="Rotation Focus" value={supervisee.specialty} />
            )}
            {preceptorNeeded && <ProfileDetail label="Preceptor Needed" value={preceptorNeeded} />}
            {format && <ProfileDetail label="Rotation Format" value={format} />}
            {expectedGraduation && (
              <ProfileDetail label="Expected Graduation" value={expectedGraduation} />
            )}
            {clinicalHours && (
              <ProfileDetail label="Clinical Hours Required" value={clinicalHours} />
            )}
            {rotationWindow && <ProfileDetail label="Rotation Window" value={rotationWindow} />}
            {supervisee.availability && (
              <ProfileDetail
                label="Availability"
                value={formatAvailability(supervisee.availability)}
              />
            )}
            {timeline && <ProfileDetail label="Timeline" value={timeline} />}
          </>
        ) : (
          <>
            {supervisee.title && (
              <ProfileDetail label="Credential / Title" value={supervisee.title} />
            )}
            {supervisee.occupation && (
              <ProfileDetail label="Occupation" value={supervisee.occupation} />
            )}
            {supervisee.specialty && (
              <ProfileDetail label="Specialty" value={supervisee.specialty} />
            )}
            {supervisorNeeded && (
              <ProfileDetail label="Supervisor Needed" value={supervisorNeeded} />
            )}
            {format && <ProfileDetail label="Supervision Format" value={format} />}
            {supervisee.availability && (
              <ProfileDetail
                label="Availability"
                value={formatAvailability(supervisee.availability)}
              />
            )}
            {hasNonMdNeed && timeline && <ProfileDetail label="Timeline" value={timeline} />}
            {/* After Timeline so it lands in the column under Availability (two-column flow). */}
            {hoursNeeded && <ProfileDetail label="Hours Needed" value={hoursNeeded} />}
          </>
        )}
        {genderIdentity && <ProfileDetail label="Gender Identity" value={genderIdentity} />}
        {languages.length > 0 && <ProfileDetail label="Languages" value={languages.join(', ')} />}
      </div>

      {/* States — where their own license is held, then where they need supervision */}
      {(supervisee.licensureState || supervisee.stateOfLicensure.length > 0) && (
        <div className="space-y-5 border-t bg-[#F0F7F3] px-6 py-5">
          {supervisee.licensureState && (
            <div>
              <div className="flex items-center gap-2">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="size-4 shrink-0 text-[#006D36]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <p className="text-sm font-semibold text-[#006D36]">Licensed in</p>
              </div>
              <StateChips states={[supervisee.licensureState]} />
            </div>
          )}
          {supervisee.stateOfLicensure.length > 0 && (
            <div>
              <div className="flex items-center gap-2">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="size-4 shrink-0 text-[#006D36]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <p className="text-sm font-semibold text-[#006D36]">
                  {copy.seekingInLabel(supervisee.stateOfLicensure.length)}
                </p>
              </div>
              <StateChips states={supervisee.stateOfLicensure} />
            </div>
          )}
        </div>
      )}

      {/* Budget */}
      {budget && (
        <div className="grid gap-4 border-t p-6 sm:grid-cols-2">
          <ProfileDetail label="Budget" value={budget} />
        </div>
      )}

      {/* Medical Director need */}
      {showMdNeed && (
        <div className="border-t px-6 pb-6 pt-4">
          <p className="text-sm font-semibold text-foreground">Medical Director</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {mdBudget && <ProfileDetail label="Monthly Budget" value={mdBudget} />}
            {mdTimeline && <ProfileDetail label="Timeline" value={mdTimeline} />}
            {supervisee.mdPreferredOccupation && (
              <ProfileDetail
                label="Preferred Occupation"
                value={supervisee.mdPreferredOccupation}
              />
            )}
            {supervisee.mdPreferredSpecialty && (
              <ProfileDetail label="Preferred Specialty" value={supervisee.mdPreferredSpecialty} />
            )}
          </div>
        </div>
      )}

      {/* About */}
      {supervisee.introduction && (
        <div className="border-t px-6 pb-6 pt-4">
          <p className="text-sm font-semibold text-foreground">About</p>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
            {supervisee.introduction}
          </p>
        </div>
      )}

      {/* What they want in a supervisor / preceptor */}
      {(supervisee.idealSupervisor || mdIdealDescription) && (
        <div className="border-t px-6 pb-6 pt-4">
          <p className="text-sm font-semibold text-foreground">{copy.lookingForHeading}</p>
          {supervisee.idealSupervisor && (
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {supervisee.idealSupervisor}
            </p>
          )}
          {mdIdealDescription && (
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {mdIdealDescription}
            </p>
          )}
        </div>
      )}

      {/* CTA — sign-in required only to contact */}
      <div className="border-t bg-muted/30 px-6 py-5">
        <p className="text-sm text-muted-foreground">
          Ready to connect? Sign in or create a free {copy.viewerNoun} account to contact{' '}
          {supervisee.fullName}.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Link
            // Preceptors browse students at the same /find-supervisees route.
            href={`/login?redirect=/find-supervisees/${superviseeId}`}
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Contact
          </Link>
          <Link
            href={copy.signupHref}
            className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-6 text-sm font-medium transition-colors hover:bg-accent"
          >
            Create free account
          </Link>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Not found (hidden, removed, or never existed)
// ---------------------------------------------------------------------------

export function SuperviseeProfileNotFound({
  directory,
  stateSlug,
  stateName,
}: {
  directory: PublicSuperviseeDirectoryPath
  stateSlug: string
  stateName: string
}) {
  const copy = SUPERVISEE_DIRECTORY_COPY[directory]
  return (
    <div className="rounded-2xl border border-dashed p-12 text-center">
      <h1 className="text-2xl font-bold text-foreground">{copy.noun} Not Found</h1>
      <p className="mt-3 text-muted-foreground">
        This {copy.noun} profile could not be found or may have been removed. Browse other{' '}
        {copy.nounPlural} in {stateName}.
      </p>
      <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        <Link
          href={`${directory}/${stateSlug}`}
          className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Browse {copy.nounPlural} in {stateName}
        </Link>
        <Link
          href={directory}
          className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-6 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          Browse all states
        </Link>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function StateChips({ states }: { states: string[] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {states.map((s) => (
        <span
          key={s}
          className="rounded-md border border-[#006D36]/20 bg-white px-3 py-1 text-sm font-semibold text-[#006D36]"
        >
          {stateAbbreviationToDisplayName(s)}{' '}
          <span className="font-normal opacity-70">({s.toUpperCase()})</span>
        </span>
      ))}
    </div>
  )
}

function ProfileDetail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-foreground">{value}</p>
    </div>
  )
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}
