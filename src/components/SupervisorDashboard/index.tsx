'use client'

import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Circle,
  CreditCard,
  Eye,
  EyeOff,
  FileSignature,
  HelpCircle,
  LayoutDashboard,
  Mail,
  MessageCircle,
  ShieldCheck,
  Star,
  UserCog,
  Wallet,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'

import { OwnIdentityDetails, OwnPronouns } from '@/components/Dashboard/IdentitySummary'
import { ProfilePreviewCard } from '@/components/Dashboard/shared'
import {
  SubscriptionModal,
  SupervisorDashboardSubscription,
} from '@/components/Dashboard/subscription'
import { EditSupervisorProfileModal } from '@/components/EditSupervisorProfileModal'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { IN_APP_MONTHLY_ENABLED, IN_APP_PAYMENTS_ENABLED } from '@/lib/constants/feature-flags'
import { isFreePlan } from '@/lib/constants/subscription-plans'
import {
  useCertificateOptions,
  useHiresList,
  usePatientPopulationOptions,
  usePayoutStatusQuery,
  useSupervisorProfile,
  useSupervisorTypeOptions,
  useUser,
} from '@/lib/hooks'
import { mergeSupervisorProfileDisplayName } from '@/lib/profile/supervisor-profile-display'
import { cn } from '@/lib/utils'
import { getDisplayCertifications } from '@/lib/utils/certifications'
import { getOwnIdentitySummary } from '@/lib/utils/identity-display'
import {
  formatNameWithCredentials,
  formatSupervisorTypeWithOfferings,
  requiresWeeklyHoursAvailable,
  resolveOptionLabels,
} from '@/lib/utils/profile-formatters'
import { getAgreementStage } from '@/lib/utils/supervision-status'
import { hasLegacyMonthlyFee } from '@/lib/utils/supervisor-type'
import type { PayoutAccountStatus } from '@/types/payouts'
import type {
  Subscription,
  SupervisorProfileData,
  VerificationStatus,
} from '@/types/supervisor-profile'

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Per-field checks aligned with the supervisor profile editor:
 * - Occupation is stored on the user / `occupationId`, not only `profession`.
 * - Licensure states are often in `user.stateOfLicensure[]`, not only `stateLicense`.
 * - License can be an upload (`licenseUrl` / `licenseObjectKey`) without a typed number.
 * - Short bio may live in `describeYourself` or `professionalSummary`.
 */
function getSupervisorProfileCompletionChecks(profile: SupervisorProfileData): boolean[] {
  const hasOccupation = Boolean(
    profile.profession?.trim() ||
    profile.professionOther?.trim() ||
    profile.occupationId ||
    profile.user.occupation?.id ||
    profile.occupation?.id,
  )

  const hasLicenseIdOrFile =
    (profile.licenses?.some((license) => license.licenseNumber?.trim()) ?? false) ||
    Boolean(profile.licenseNumber?.trim()) ||
    Boolean(profile.licenseUrl?.trim()) ||
    Boolean(profile.licenseObjectKey?.trim())

  const hasStateLicenseInfo =
    (profile.licenses?.some((license) => license.state?.trim()) ?? false) ||
    Boolean(profile.stateLicense?.trim()) ||
    (profile.user.stateOfLicensure?.length ?? 0) > 0

  const hasFee = Boolean(profile.supervisionFeeAmount)

  // Medical Directors don't track weekly hours.
  const hasWeeklyHours =
    !requiresWeeklyHoursAvailable(profile.supervisorType) ||
    Boolean(profile.weeklyHoursAvailable?.trim())

  const hasBio =
    Boolean(profile.professionalSummary?.trim()) || Boolean(profile.describeYourself?.trim())

  const hasCredentialType = Boolean(
    profile.licenseType?.trim() ||
    profile.degreeType?.trim() ||
    profile.licenses?.some((license) => license.licenseType?.trim()),
  )

  return [
    Boolean(profile.user.profilePhotoUrl?.trim()),
    hasCredentialType,
    Boolean(profile.supervisorType?.trim()),
    hasOccupation,
    hasLicenseIdOrFile,
    hasStateLicenseInfo,
    Boolean(profile.yearsOfExperience?.trim()),
    Boolean(profile.supervisionFormat),
    Boolean(profile.availability?.trim()),
    hasWeeklyHours,
    hasFee,
    hasBio,
    (profile.certification?.length ?? 0) > 0,
    (profile.patientPopulation?.length ?? 0) > 0,
    Boolean(profile.user.city?.trim()),
    Boolean(profile.user.state?.trim()),
  ]
}

function getProfileCompletion(profile: SupervisorProfileData): number {
  const checks = getSupervisorProfileCompletionChecks(profile)
  if (checks.length === 0) return 0
  const filled = checks.filter(Boolean).length
  return Math.round((filled / checks.length) * 100)
}

function getSupervisorProfileIncompleteStepCount(profile: SupervisorProfileData): number {
  return getSupervisorProfileCompletionChecks(profile).filter((c) => !c).length
}

type StepStatus = 'done' | 'current' | 'upcoming'

interface ChecklistStep {
  label: string
  description: string
  status: StepStatus
  /** When current, show “Upgrade plan” and open the choose-plan modal */
  choosePlanAction?: boolean
  /** When current, no Start link — show admin review label instead */
  adminReviewStep?: boolean
  /** When current, link to Billing → Payouts (Stripe onboarding) */
  payoutsAction?: { status: PayoutAccountStatus }
}

/**
 * Payout onboarding as seen by the checklist. `undefined` = not applicable
 * (flag off, monthly-retainer supervisor while monthly billing is off, or
 * status unavailable), so the step is omitted rather than blocking setup on
 * something we can't read.
 */
type ChecklistPayoutStatus = PayoutAccountStatus | undefined

/** Supervisors paid in the app need a payout account: hourly, and monthly once that's billed in-app. */
function payoutStepApplies(profile: SupervisorProfileData): boolean {
  if (!IN_APP_PAYMENTS_ENABLED) return false
  return profile.supervisionFeeType?.toUpperCase() !== 'MONTHLY' || IN_APP_MONTHLY_ENABLED
}

function hasActiveSubscription(profile: SupervisorProfileData): boolean {
  return (
    profile.user.subscriptions?.some((s) => s.status === 'ACTIVE' || s.status === 'TRIALING') ??
    false
  )
}

/** Premium / paid platform access — excludes the default free tier (ACTIVE at registration). */
function hasActivePaidSupervisionSubscription(profile: SupervisorProfileData): boolean {
  return (
    profile.user.subscriptions?.some(
      (s) => (s.status === 'ACTIVE' || s.status === 'TRIALING') && !!s.plan && !isFreePlan(s.plan),
    ) ?? false
  )
}

/**
 * True when the user previously completed a paid subscription (it was activated — has a
 * currentPeriodStart) but it has since lapsed or been canceled. Excludes abandoned checkouts
 * (INACTIVE with no currentPeriodStart) since those were never activated.
 */
function hadLapsedPaidSubscription(profile: SupervisorProfileData): boolean {
  return (
    profile.user.subscriptions?.some(
      (s) =>
        !!s.plan &&
        !isFreePlan(s.plan) &&
        !!s.stripeSubscriptionId &&
        !!s.currentPeriodStart &&
        (s.status === 'INACTIVE' || s.status === 'CANCELED'),
    ) ?? false
  )
}

function getPrimaryDashboardSubscription(profile: SupervisorProfileData): Subscription | undefined {
  const subs = profile.user.subscriptions ?? []
  const entitledStatuses: Subscription['status'][] = ['ACTIVE', 'TRIALING', 'PAST_DUE']
  const isPaidStripePlan = (s: Subscription) =>
    !!s.stripeSubscriptionId && !!s.plan && s.plan.priceInCents > 0

  const entitledPaid = subs.find((s) => entitledStatuses.includes(s.status) && isPaidStripePlan(s))
  const completingPaid = subs.find(
    (s) => isPaidStripePlan(s) && (s.status === 'INACTIVE' || s.status === 'UNPAID'),
  )

  return (
    entitledPaid ??
    completingPaid ??
    subs.find((s) => entitledStatuses.includes(s.status)) ??
    subs[0]
  )
}

function getChecklist(
  profile: SupervisorProfileData,
  payoutStatus: ChecklistPayoutStatus,
): ChecklistStep[] {
  const detailsDone = !!(
    profile.availability &&
    (!requiresWeeklyHoursAvailable(profile.supervisorType) || profile.weeklyHoursAvailable) &&
    profile.supervisionFeeAmount &&
    profile.supervisionFormat
  )
  const subscribed = hasActiveSubscription(profile)
  const paidSupervisionActive = hasActivePaidSupervisionSubscription(profile)
  const fullProfileDone = detailsDone && subscribed
  const verified = profile.verificationStatus === 'APPROVED'

  const subscribeStatus: StepStatus = paidSupervisionActive
    ? 'done'
    : profile.user.emailVerified && detailsDone
      ? 'current'
      : 'upcoming'

  const steps: ChecklistStep[] = [
    {
      label: 'Create your account',
      description: 'Account registered successfully',
      status: 'done',
    },
    {
      label: 'Verify your email',
      description: 'Email confirmed',
      status: profile.user.emailVerified ? 'done' : 'current',
    },
    {
      label: 'Complete full profile details',
      description: 'Availability, fees, and supervision format',
      status: detailsDone ? 'done' : profile.user.emailVerified ? 'current' : 'upcoming',
    },
    {
      label: 'Subscribe to our app',
      description: 'Choose a plan to unlock full platform access.',
      status: subscribeStatus,
      choosePlanAction: true,
    },
    {
      label: 'Await admin verification',
      description: 'Review typically takes 2–3 business days',
      status: verified ? 'done' : fullProfileDone ? 'current' : 'upcoming',
      adminReviewStep: true,
    },
  ]

  // Sending an in-app billed agreement requires a payout account, so surface it
  // here instead of letting the supervisor discover it on "Sign & Send". It is
  // last on purpose: it never gates admin review or accepting requests.
  if (payoutStepApplies(profile) && payoutStatus !== undefined) {
    steps.push({
      label: 'Set up payouts',
      description:
        profile.supervisionFeeType?.toUpperCase() === 'MONTHLY'
          ? "Connect your bank account to receive your clients' monthly payments"
          : 'Connect your bank account to get paid for in-app supervision sessions',
      status: payoutStatus === 'ready' ? 'done' : subscribed ? 'current' : 'upcoming',
      payoutsAction: { status: payoutStatus },
    })
  }

  return steps
}

/** True when every setup checklist step is `done` (matches the n/n count in Setup Checklist). */
function isSupervisorSetupFullyComplete(
  profile: SupervisorProfileData,
  payoutStatus: ChecklistPayoutStatus,
): boolean {
  return getChecklist(profile, payoutStatus).every((step) => step.status === 'done')
}

const PAYOUT_STEP_CTA: Record<PayoutAccountStatus, string> = {
  not_started: 'Set up →',
  incomplete: 'Continue →',
  action_required: 'Update details →',
  pending: 'Verifying',
  ready: 'Done',
}

function formatFee(amount: number | null | undefined, type: string | null | undefined): string {
  if (!amount) return '—'
  const label = type === 'HOURLY' ? '/hr' : type === 'MONTHLY' ? '/month' : '/session'
  return `$${amount}${label}`
}

function formatFormat(fmt: string | null | undefined): string {
  if (!fmt) return ''
  return { IN_PERSON: 'In-Person', VIRTUAL: 'Virtual', HYBRID: 'Hybrid' }[fmt] ?? fmt
}

function formatAvailability(value: string | null | undefined): string {
  if (!value) return '—'
  const map: Record<string, string> = {
    WEEKDAYS: 'Weekdays',
    WEEKENDS: 'Weekends',
    EVENINGS: 'Evenings',
    MORNINGS: 'Mornings',
    BY_APPOINTMENT: 'By Appointment',
    FLEXIBLE: 'Flexible',
    FULL_TIME: 'Full Time',
    PART_TIME: 'Part Time',
  }
  return (
    map[value] ??
    value
      .toLowerCase()
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase())
  )
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

// ─── Small reusable pieces ───────────────────────────────────────────────────

function CircularProgress({ value }: { value: number }) {
  const r = 28
  const circ = 2 * Math.PI * r
  const offset = circ - (value / 100) * circ
  return (
    <div className="relative flex size-20 items-center justify-center">
      <svg className="size-20 -rotate-90" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="5" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="white"
          strokeWidth="5"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-base font-bold text-white">{value}%</span>
    </div>
  )
}

function StepIcon({ status }: { status: StepStatus }) {
  if (status === 'done') return <CheckCircle2 className="size-5 shrink-0 text-primary" />
  if (status === 'current')
    return <Circle className="size-5 shrink-0 fill-amber-400 text-amber-400" />
  return <Circle className="size-5 shrink-0 text-muted-foreground/30" />
}

function VerificationBadge({ status }: { status: VerificationStatus }) {
  if (status === 'APPROVED')
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
        ● Approved
      </span>
    )
  if (status === 'REJECTED')
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
        ● Rejected
      </span>
    )
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
      ● Pending Review
    </span>
  )
}

// ─── Skeleton loading state ───────────────────────────────────────────────────

function SupervisorDashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-40 w-full rounded-2xl" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <Skeleton className="h-64 rounded-xl lg:col-span-3" />
        <Skeleton className="h-64 rounded-xl lg:col-span-2" />
      </div>
    </div>
  )
}

// ─── Dashboard sections ───────────────────────────────────────────────────────

function WelcomeBanner({
  profile,
  completion,
  payoutStatus,
}: {
  profile: SupervisorProfileData
  completion: number
  payoutStatus: ChecklistPayoutStatus
}) {
  const composedName = `${profile.user.firstName ?? ''} ${profile.user.lastName ?? ''}`.trim()
  const name = profile.user.fullName ?? (composedName || profile.user.email)
  const isPending = profile.verificationStatus === 'PENDING'

  const setupComplete = useMemo(
    () => isSupervisorSetupFullyComplete(profile, payoutStatus),
    [profile, payoutStatus],
  )

  const isNewUser = useMemo(() => {
    if (!profile.user.createdAt) return false
    const now = new Date()
    return now.getTime() - new Date(profile.user.createdAt).getTime() < 24 * 60 * 60 * 1000
  }, [profile.user.createdAt])

  return (
    <div className="relative overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {isNewUser ? `Welcome, ${name}` : `Welcome back, ${name}`}
            </h1>
            <p className="mt-1 text-sm opacity-80">
              {setupComplete
                ? 'Your supervisor profile is verified and ready for supervisees.'
                : "Let's complete your supervisor setup and get your profile live."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
              <span
                className={cn(
                  'size-1.5 rounded-full',
                  setupComplete ? 'bg-emerald-300' : 'bg-amber-300',
                )}
              />
              {setupComplete ? 'Setup complete' : 'Profile setup in progress'}
            </span>
            {isPending && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
                <span className="size-1.5 rounded-full bg-amber-300" />
                Verification: Pending Review
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1">
          <CircularProgress value={completion} />
          <span className="text-xs font-medium opacity-70">Profile Completion</span>
        </div>
      </div>
    </div>
  )
}

/**
 * Owner-only nudge for legacy-migrated license data: shown when a migrated
 * license row awaits state confirmation or a licensed state has no license
 * details yet. Informational only — never blocks the supervisor.
 */
function LicenseReviewBanner({
  profile,
  onEditClick,
}: {
  profile: SupervisorProfileData
  onEditClick: () => void
}) {
  const statesNeedingDetails = profile.statesNeedingDetails ?? []

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-600" />
        <div>
          <p className="text-sm font-medium text-amber-900">Confirm your license details</p>
          <p className="text-sm text-amber-800">
            {statesNeedingDetails.length > 0
              ? `We have license details for some of your licensed states, but not for ${statesNeedingDetails.join(', ')}. `
              : ''}
            Please review each license and confirm its number, state, and expiration date.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onEditClick}
        className="shrink-0 rounded-lg border border-amber-300 bg-white px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100"
      >
        Review licenses
      </button>
    </div>
  )
}

/**
 * Action item: accepted supervisees still waiting for an agreement. Accepting a
 * request doesn't start supervision — the supervisor must send an agreement and
 * the supervisee must sign it — so surface the count until it reaches zero.
 */
function AgreementActionBanner() {
  // limit 0 = all accepted hires (same convention as the My Supervisees page).
  const { data } = useHiresList(1, 0, 'ACCEPTED', 'supervisors')
  const items = data?.items ?? []
  const notSent = items.filter((hire) => getAgreementStage(hire) === 'NOT_SENT')
  const awaitingSignature = items.filter((hire) => getAgreementStage(hire) === 'AWAITING_SIGNATURE')

  if (notSent.length === 0) return null

  const names = notSent
    .slice(0, 2)
    .map((hire) => hire.supervisee.fullName?.trim().split(/\s+/)[0] ?? 'A supervisee')
  const count = notSent.length
  const who =
    count === 1
      ? names[0]
      : count === 2
        ? `${names[0]} and ${names[1]}`
        : `${names[0]}, ${names[1]}, and ${count - 2} more`

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <FileSignature className="mt-0.5 size-5 shrink-0 text-amber-600" aria-hidden />
        <div>
          <p className="text-sm font-medium text-amber-900">
            {count === 1
              ? '1 accepted supervisee is waiting for an agreement'
              : `${count} accepted supervisees are waiting for an agreement`}
          </p>
          <p className="text-sm text-amber-800">
            {who} accepted your supervision, but it doesn&apos;t formally start until you send an
            agreement and they sign it.
            {awaitingSignature.length > 0 &&
              ` ${awaitingSignature.length} more ${awaitingSignature.length === 1 ? 'is' : 'are'} awaiting signature.`}
          </p>
        </div>
      </div>
      <Link
        href="/supervisees"
        className="shrink-0 rounded-lg border border-amber-300 bg-white px-4 py-2 text-center text-sm font-medium text-amber-900 hover:bg-amber-100"
      >
        {count === 1 ? 'Send agreement' : 'Send agreements'}
      </Link>
    </div>
  )
}

/**
 * Supervisors still on the retired monthly fee type: their agreements stay on
 * monthly terms paid outside the app until they switch to an hourly rate.
 */
function LegacyMonthlyFeeBanner({ onEditClick }: { onEditClick: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <Wallet className="mt-0.5 size-5 shrink-0 text-amber-600" aria-hidden />
        <div>
          <p className="text-sm font-medium text-amber-900">
            Set your hourly rate to get paid through Find a Supervisor
          </p>
          <p className="text-sm text-amber-800">
            Supervision is now billed hourly in the app: supervisees are charged each week for the
            hours you log and you&apos;re paid every Tuesday for the previous week. Your profile
            still has a monthly fee, so your agreements are paid outside the app until you switch to
            Hourly.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onEditClick}
        className="shrink-0 rounded-lg border border-amber-300 bg-white px-4 py-2 text-center text-sm font-medium text-amber-900 hover:bg-amber-100"
      >
        Switch to Hourly
      </button>
    </div>
  )
}

function StatusCards({
  profile,
  completion,
}: {
  profile: SupervisorProfileData
  completion: number
}) {
  const stepsRemaining = getSupervisorProfileIncompleteStepCount(profile)
  const stepsRemainingLabel =
    stepsRemaining === 0
      ? 'All tracked fields complete'
      : stepsRemaining === 1
        ? '1 step remaining'
        : `${stepsRemaining} steps remaining`

  // Public visibility uses the same gate the backend search applies:
  // approved AND not hidden. `hideProfile` (settings) is the source of truth —
  // the admin hide toggle sets it, while `visibilityStatus` can be stale.
  const isProfileHidden = profile.user.supervisorSettings?.hideProfile === true
  const isPubliclyVisible = profile.verificationStatus === 'APPROVED' && !isProfileHidden

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* Email */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Email
          </CardTitle>
          <Mail className="size-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="space-y-1">
          {profile.user.emailVerified ? (
            <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
              ✓ Verified
            </Badge>
          ) : (
            <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">Unverified</Badge>
          )}
          <p className="truncate text-sm text-muted-foreground">{profile.user.email}</p>
        </CardContent>
      </Card>

      {/* Profile Completion */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Profile Completion
          </CardTitle>
          <LayoutDashboard className="size-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="space-y-2">
          <Badge
            className={cn(
              'hover:opacity-100',
              completion >= 80 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700',
            )}
          >
            ● {completion}% Complete
          </Badge>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${completion}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">{stepsRemainingLabel}</p>
        </CardContent>
      </Card>

      {/* Verification Status */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Verification Status
          </CardTitle>
          <ShieldCheck className="size-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="space-y-1">
          <VerificationBadge status={profile.verificationStatus} />
          <p className="text-sm text-muted-foreground">
            {profile.verificationStatus === 'APPROVED' && 'Profile is verified'}
            {profile.verificationStatus === 'PENDING' && 'Admin review in progress'}
            {profile.verificationStatus === 'REJECTED' &&
              (profile.verificationNotes ?? 'Review required')}
          </p>
        </CardContent>
      </Card>

      {/* Profile Visibility */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Profile Visibility
          </CardTitle>
          {isPubliclyVisible ? (
            <Eye className="size-4 text-muted-foreground" />
          ) : (
            <EyeOff className="size-4 text-muted-foreground" />
          )}
        </CardHeader>
        <CardContent className="space-y-1">
          {isPubliclyVisible ? (
            <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">● Public</Badge>
          ) : (
            <Badge className="bg-muted text-muted-foreground hover:bg-muted">● Hidden</Badge>
          )}
          <p className="text-sm text-muted-foreground">
            {isProfileHidden
              ? 'Hidden from supervisees'
              : profile.verificationStatus === 'APPROVED'
                ? 'Visible to supervisees'
                : 'Visible after verification'}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function SetupChecklist({
  profile,
  payoutStatus,
  onOpenChoosePlanModal,
  onEditProfileClick,
}: {
  profile: SupervisorProfileData
  payoutStatus: ChecklistPayoutStatus
  onOpenChoosePlanModal: () => void
  /** "Start →" on the profile-details step opens the Edit Profile modal. */
  onEditProfileClick: () => void
}) {
  const steps = getChecklist(profile, payoutStatus)
  const doneCount = steps.filter((s) => s.status === 'done').length

  function adminReviewTrailingLabel(): string {
    if (profile.verificationStatus === 'REJECTED') return 'Not approved'
    return 'Reviewing'
  }

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-center justify-between border-b pb-3">
        <div>
          <CardTitle className="text-base font-semibold">Setup Checklist</CardTitle>
          <p className="text-sm text-muted-foreground">Complete all steps to go live</p>
        </div>
        <span className="text-sm font-semibold text-muted-foreground">
          {doneCount}/{steps.length}
        </span>
      </CardHeader>
      <CardContent className="flex-1 pt-4">
        <ol className="space-y-4">
          {steps.map((step, i) => (
            <li key={i} className="flex items-start gap-3">
              <StepIcon status={step.status} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'text-sm font-medium',
                      step.status === 'upcoming' && 'text-muted-foreground',
                    )}
                  >
                    {step.label}
                  </span>
                  {step.status === 'done' && (
                    <span className="shrink-0 text-xs font-medium text-emerald-600">Done</span>
                  )}
                  {step.status === 'current' && step.choosePlanAction && (
                    <button
                      type="button"
                      onClick={onOpenChoosePlanModal}
                      className="shrink-0 rounded-md bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                    >
                      Upgrade plan
                    </button>
                  )}
                  {step.status === 'current' && !step.choosePlanAction && step.adminReviewStep && (
                    <span className="shrink-0 text-xs font-medium text-amber-700">
                      {adminReviewTrailingLabel()}
                    </span>
                  )}
                  {step.status === 'current' &&
                    step.payoutsAction &&
                    (step.payoutsAction.status === 'pending' ? (
                      <span className="shrink-0 text-xs font-medium text-amber-700">
                        {PAYOUT_STEP_CTA.pending}
                      </span>
                    ) : (
                      <Link
                        href="/billing?tab=earnings"
                        className={cn(
                          'shrink-0 rounded-md px-2 py-0.5 text-xs font-medium',
                          step.payoutsAction.status === 'action_required'
                            ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                            : 'bg-primary text-primary-foreground hover:opacity-90',
                        )}
                      >
                        {PAYOUT_STEP_CTA[step.payoutsAction.status]}
                      </Link>
                    ))}
                  {step.status === 'current' &&
                    !step.choosePlanAction &&
                    !step.adminReviewStep &&
                    !step.payoutsAction && (
                      <button
                        type="button"
                        onClick={onEditProfileClick}
                        className="shrink-0 rounded-md bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground"
                      >
                        Start →
                      </button>
                    )}
                  {step.status === 'upcoming' && (
                    <span className="shrink-0 text-xs text-muted-foreground">Upcoming</span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
}

function ProfilePreview({
  profile,
  onEditClick,
}: {
  profile: SupervisorProfileData
  onEditClick: () => void
}) {
  const { data: certificationOptions = [] } = useCertificateOptions()
  const { data: patientPopulationOptions = [] } = usePatientPopulationOptions()
  const { data: supervisorTypeOptions = [] } = useSupervisorTypeOptions()

  const composedName = `${profile.user.firstName ?? ''} ${profile.user.lastName ?? ''}`.trim()
  const name = profile.user.fullName ?? (composedName || '—')
  const location = [profile.user.city, profile.user.state].filter(Boolean).join(', ')
  const fmt = formatFormat(profile.supervisionFormat)
  const metaLine = location || fmt ? `${location}${location && fmt ? ' · ' : ''}${fmt}` : undefined

  const tags = useMemo(() => {
    const certLabels = resolveOptionLabels(
      getDisplayCertifications(profile.certification),
      certificationOptions,
    )
    const popLabels = resolveOptionLabels(profile.patientPopulation ?? [], patientPopulationOptions)
    // Occupation/specialty come from the supervisor PROFILE (hierarchy strings) —
    // the account-level user.occupation/specialty relations are jobseeker-side
    // leftovers and can hold unrelated values (e.g. "Accountant").
    return [profile.supervisorSpecialty, profile.supervisorOccupation, ...certLabels, ...popLabels]
      .filter((v): v is string => Boolean(v?.trim()))
      .slice(0, 5)
  }, [profile, certificationOptions, patientPopulationOptions])

  const identitySummary = getOwnIdentitySummary(profile.user)

  return (
    <ProfilePreviewCard
      title="My Profile"
      description="Your supervisor profile details"
      headerAction={
        <button
          type="button"
          onClick={onEditClick}
          className="text-sm font-medium text-primary hover:underline"
        >
          Edit Profile →
        </button>
      }
      avatar={{ fullName: name, photoUrl: profile.user.profilePhotoUrl, size: 'lg' }}
      identity={{
        name: (
          <>
            {formatNameWithCredentials(name, profile.professionalCredentials)}
            <OwnPronouns block={identitySummary.pronouns} />
          </>
        ),
        subline:
          [
            profile.licenseType,
            // Primary type plus any Medical Director secondary offerings
            formatSupervisorTypeWithOfferings(
              profile.supervisorType,
              profile.offerings,
              supervisorTypeOptions,
              '',
            ),
            profile.profession,
          ]
            .filter((part) => Boolean(part?.trim()))
            .join(' · ') || '—',
        meta: metaLine,
        // Own values (even while hidden) so the supervisor sees what they entered
        details: <OwnIdentityDetails summary={identitySummary} />,
      }}
      stats={[
        { value: profile.yearsOfExperience ?? '—', label: 'Yrs Exp.' },
        { value: profile.totalCompletedSupervision ?? 0, label: 'Completed' },
        {
          value: formatAvailability(profile.availability),
          label: 'Availability',
        },
      ]}
    >
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <Badge key={tag} variant="outline" className="text-xs">
              {tag}
            </Badge>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm">
        <span className="font-semibold text-primary">
          {formatFee(profile.supervisionFeeAmount, profile.supervisionFeeType)}
        </span>
        {profile.acceptingSupervisees ? (
          <span className="text-xs font-medium text-emerald-600">Accepting now</span>
        ) : (
          <span className="text-xs text-muted-foreground">Not accepting</span>
        )}
      </div>
    </ProfilePreviewCard>
  )
}

function VerificationPanel({ profile }: { profile: SupervisorProfileData }) {
  if (profile.verificationStatus === 'APPROVED') return null

  const isRejected = profile.verificationStatus === 'REJECTED'

  return (
    <div
      className={cn(
        'flex flex-col gap-4 rounded-xl border p-5 sm:flex-row sm:items-start',
        isRejected ? 'border-red-200 bg-red-50' : 'border-amber-200 bg-amber-50',
      )}
    >
      <AlertCircle
        className={cn('mt-0.5 size-5 shrink-0', isRejected ? 'text-red-500' : 'text-amber-500')}
      />
      <div className="flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-foreground">
            {isRejected ? 'Profile Verification Issue' : 'Profile Under Review'}
          </p>
          <VerificationBadge status={profile.verificationStatus} />
        </div>
        <p className="text-sm text-muted-foreground">
          {isRejected
            ? (profile.verificationNotes ??
              'Your profile requires updates before it can be approved.')
            : 'Your supervisor profile has been submitted and is currently under admin review. Your profile will remain hidden from supervisee searches until the review is complete. This process typically takes 2–3 business days.'}
        </p>
      </div>
      <div className="flex shrink-0 flex-col gap-2 sm:items-end">
        <Link
          href="/contact-us"
          className="flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <MessageCircle className="size-4" /> Contact Support
        </Link>
      </div>
    </div>
  )
}

function QuickActions({ onEditProfileClick }: { onEditProfileClick: () => void }) {
  const router = useRouter()

  const actions = [
    {
      icon: UserCog,
      label: 'Complete Profile',
      description: 'Fill missing details',
      link: 'Edit profile →',
      onClick: onEditProfileClick,
    },
    {
      icon: CalendarDays,
      label: 'Edit Availability',
      description: 'Set your schedule',
      link: 'Manage →',
      onClick: onEditProfileClick,
    },
    {
      icon: Wallet,
      label: 'Update Fees',
      description: 'Set session pricing',
      link: 'Edit fees →',
      onClick: onEditProfileClick,
    },
    {
      icon: Eye,
      label: 'Edit Profile',
      description: 'Update your info',
      link: 'Edit now →',
      onClick: onEditProfileClick,
    },
    {
      icon: HelpCircle,
      label: 'Contact Support',
      description: 'Get help from our team',
      link: 'Message us →',
      onClick: () => {
        router.push('/contact-us')
      },
    },
  ]

  return (
    <Card>
      <CardHeader className="border-b pb-3">
        <CardTitle className="text-base font-semibold">Quick Actions</CardTitle>
        <p className="text-sm text-muted-foreground">Jump to key tasks from here</p>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {actions.map(({ icon: Icon, label, description, link, onClick }) => (
            <button
              key={label}
              type="button"
              onClick={onClick}
              className="group flex flex-col gap-2 rounded-xl border border-border p-3 text-left transition-colors hover:border-primary/30 hover:bg-primary/5"
            >
              <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10">
                <Icon className="size-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium leading-tight">{label}</p>
                <p className="text-xs text-muted-foreground">{description}</p>
              </div>
              <span className="mt-auto text-xs font-medium text-primary">{link}</span>
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function TipsAndHelp() {
  const tips = [
    'Complete your profile to 100% — profiles with full bios, licenses, and availability details get approved faster.',
    'Upload your license document — a clear photo or PDF of your active license is required for verification.',
    'Add a professional summary — describe your supervision style, specialties, and approach in 3–5 sentences.',
    'Set your availability and fees — supervisees want to know when you&apos;re available and at what cost upfront.',
  ]

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Tips */}
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle className="text-base font-semibold">Tips for Faster Approval</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <ol className="space-y-3">
            {tips.map((tip, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {i + 1}
                </span>
                <span className="text-muted-foreground">{tip.replace('&apos;', "'")}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {/* Verification guide + Need Help */}
      <div className="space-y-4">
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="flex items-start gap-3 pt-5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <BookOpen className="size-5 text-primary" />
            </div>
            <div className="space-y-1">
              <p className="font-semibold">Verification Guide</p>
              <p className="text-sm text-muted-foreground">
                Learn what the admin review process involves and how to prepare your account for
                approval.
              </p>
              <Link
                href="/verification-guide"
                className="mt-1 inline-block text-sm font-medium text-primary hover:underline"
              >
                Read the guide →
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b pb-3">
            <CardTitle className="text-base font-semibold">Need Help?</CardTitle>
          </CardHeader>
          <CardContent className="divide-y pt-0">
            <Link
              href="/faq"
              className="flex w-full items-center justify-between py-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <span className="flex items-center gap-2">
                <Star className="size-4" />
                Read the FAQ
              </span>
              <ChevronRight className="size-4" />
            </Link>
            <Link
              href="/contact-us"
              className="flex w-full items-center justify-between py-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <span className="flex items-center gap-2">
                <Mail className="size-4" />
                Contact Us
              </span>
              <ChevronRight className="size-4" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function BillingSection({ profile }: { profile: SupervisorProfileData }) {
  const sub = getPrimaryDashboardSubscription(profile)
  if (!sub) return null
  if (isFreePlan(sub.plan)) return null

  // Abandoned checkouts produce an INACTIVE/UNPAID record with no currentPeriodStart
  // (Stripe keeps the subscription in default_incomplete until payment succeeds). These
  // were never activated, so hide the section — it only applies to real subscriptions.
  if ((sub.status === 'INACTIVE' || sub.status === 'UNPAID') && !sub.currentPeriodStart) return null

  const isEntitled =
    sub.status === 'ACTIVE' || sub.status === 'TRIALING' || sub.status === 'PAST_DUE'
  const isCancelingAtPeriodEnd =
    !!sub.cancelAtPeriodEnd &&
    (sub.status === 'ACTIVE' || sub.status === 'TRIALING' || sub.status === 'PAST_DUE')

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between border-b pb-3">
        <div>
          <CardTitle className="text-base font-semibold">Billing &amp; Subscription</CardTitle>
          <p className="text-sm text-muted-foreground">Manage your plan and payment details</p>
        </div>
        <Link
          href="/billing?tab=subscription"
          className="flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <CreditCard className="size-4" /> Manage Billing
        </Link>
      </CardHeader>
      <CardContent className="grid gap-6 pt-4 sm:grid-cols-2">
        {/* Current plan */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">Current Plan</p>
            {isCancelingAtPeriodEnd && (
              <Badge className="border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-100">
                Canceled · Premium until {formatDate(sub.currentPeriodEnd)}
              </Badge>
            )}
            {isEntitled && !isCancelingAtPeriodEnd && (
              <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                ● Active
              </Badge>
            )}
          </div>
          <div className="rounded-xl border p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-semibold">{sub.plan.name}</p>
                <p className="text-xs text-muted-foreground">Supervisor plan</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold">{formatCents(sub.plan.priceInCents)}</p>
                <p className="text-xs text-muted-foreground lowercase">{sub.plan.billingCycle}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Next invoice */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">
              {isCancelingAtPeriodEnd ? 'Access & billing' : 'Next Invoice'}
            </p>
            {isCancelingAtPeriodEnd && (
              <span className="text-xs text-amber-800">No further charges after end date</span>
            )}
          </div>
          <div className="rounded-xl border p-4">
            {isCancelingAtPeriodEnd ? (
              <>
                <p className="text-sm font-medium text-foreground">Premium access until</p>
                <p className="mt-1 text-2xl font-bold">{formatDate(sub.currentPeriodEnd)}</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Your subscription will not renew. You keep full platform access until this date.
                </p>
              </>
            ) : (
              <>
                <p className="text-2xl font-bold">{formatCents(sub.plan.priceInCents)}</p>
                <p className="text-sm text-muted-foreground">
                  Due on {formatDate(sub.currentPeriodEnd)}
                </p>
                {sub.currentPeriodEnd && !sub.cancelAtPeriodEnd && (
                  <span className="mt-1 inline-block text-xs text-emerald-600">● Auto-renews</span>
                )}
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function SupervisorDashboard() {
  const { user } = useUser()
  const { data: profile, isLoading, isError } = useSupervisorProfile()
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [choosePlanModalOpen, setChoosePlanModalOpen] = useState(false)
  // Checklist "Set up payouts" step; skipped (not failed) when the status can't be read.
  const payoutQuery = usePayoutStatusQuery(
    IN_APP_PAYMENTS_ENABLED && profile != null && payoutStepApplies(profile),
  )
  const payoutStatus: ChecklistPayoutStatus = payoutQuery.data?.status

  if (isLoading) return <SupervisorDashboardSkeleton />

  if (isError || !profile) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-16 text-center">
        <AlertCircle className="mb-3 size-10 text-muted-foreground/50" />
        <p className="font-medium text-foreground">Could not load your profile</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Please refresh the page or contact support if this persists.
        </p>
      </div>
    )
  }

  const enrichedProfile = mergeSupervisorProfileDisplayName(profile, user)
  const completion = getProfileCompletion(profile)

  const primarySubscription = getPrimaryDashboardSubscription(enrichedProfile)

  return (
    <>
      <div className="space-y-6">
        <WelcomeBanner
          profile={enrichedProfile}
          completion={completion}
          payoutStatus={payoutStatus}
        />
        {profile.licenseReviewNeeded ? (
          <LicenseReviewBanner
            profile={enrichedProfile}
            onEditClick={() => setEditModalOpen(true)}
          />
        ) : null}
        {IN_APP_PAYMENTS_ENABLED &&
          hasLegacyMonthlyFee(profile.supervisorType ?? '', profile.supervisionFeeType) && (
            <LegacyMonthlyFeeBanner onEditClick={() => setEditModalOpen(true)} />
          )}
        <AgreementActionBanner />
        <StatusCards profile={enrichedProfile} completion={completion} />

        <div className="grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <SetupChecklist
              profile={enrichedProfile}
              payoutStatus={payoutStatus}
              onOpenChoosePlanModal={() => setChoosePlanModalOpen(true)}
              onEditProfileClick={() => setEditModalOpen(true)}
            />
          </div>
          <div className="lg:col-span-2">
            <ProfilePreview profile={enrichedProfile} onEditClick={() => setEditModalOpen(true)} />
          </div>
        </div>

        <VerificationPanel profile={enrichedProfile} />
        <QuickActions onEditProfileClick={() => setEditModalOpen(true)} />
        <SupervisorDashboardSubscription
          isSubscribed={hasActiveSubscription(enrichedProfile)}
          planName={primarySubscription?.plan?.name}
          plan={primarySubscription?.plan}
          subscriptionStatus={primarySubscription?.status}
          currentPeriodEnd={primarySubscription?.currentPeriodEnd}
          cancelAtPeriodEnd={primarySubscription?.cancelAtPeriodEnd}
          hadPremium={hadLapsedPaidSubscription(enrichedProfile)}
          onOpenChoosePlanModal={() => setChoosePlanModalOpen(true)}
        />
        <TipsAndHelp />
        <BillingSection profile={enrichedProfile} />
      </div>

      <EditSupervisorProfileModal
        open={editModalOpen}
        onOpenChange={setEditModalOpen}
        profile={enrichedProfile}
      />
      <SubscriptionModal open={choosePlanModalOpen} onOpenChange={setChoosePlanModalOpen} />
    </>
  )
}
