import type { RecommendedSupervisorApiItem } from '@/lib/api/supervisors'
import type { User } from '@/types'
import type { HireListItem, UpcomingSessionItem } from '@/types/hire'
import type { SuperviseeProfileData } from '@/types/supervisee-profile'

import { SuperviseeDashboardActionNeeded } from './SuperviseeDashboardActionNeeded'
import { SuperviseeDashboardActiveRequests } from './SuperviseeDashboardActiveRequests'
import { SuperviseeDashboardActivityCard } from './SuperviseeDashboardActivityCard'
import { SuperviseeDashboardGoalsProgressCard } from './SuperviseeDashboardGoalsProgressCard'
import { SuperviseeDashboardHeader } from './SuperviseeDashboardHeader'
import { SuperviseeDashboardNeedHelp } from './SuperviseeDashboardNeedHelp'
import {
  SuperviseeDashboardProfileDetails,
  SuperviseeDashboardProfileDetailsError,
  SuperviseeDashboardProfileDetailsSkeleton,
} from './SuperviseeDashboardProfileDetails'
import { SuperviseeDashboardRecommendedSupervisors } from './SuperviseeDashboardRecommendedSupervisors'
import { SuperviseeDashboardSummaryCards } from './SuperviseeDashboardSummaryCards'
import { SuperviseeDashboardUpcomingSessionsCard } from './SuperviseeDashboardUpcomingSessionsCard'

interface SuperviseeDashboardContentProps {
  user: User | null
  completion: number
  /** All hires (pending + accepted/active + historical) for activity stats and goal tracking. */
  allHires: HireListItem[]
  /** True total hire count from the API — may exceed allHires.length when paginated. */
  totalHiresCount: number
  /** Hires the supervisee is waiting on a response for. */
  pendingHires: HireListItem[]
  /** True when the hires query failed — shown inside the Active Requests card. */
  isHiresError: boolean
  /** From GET /supervision/supervisee/upcoming-sessions — future-dated active supervision. */
  upcomingSessions: UpcomingSessionItem[]
  isUpcomingSessionsLoading: boolean
  isUpcomingSessionsError: boolean
  onRetryUpcomingSessions: () => void
  recommendedSupervisors: RecommendedSupervisorApiItem[]
  /** Total count from API pagination (all eligible, not just current page). */
  totalRecommendedCount: number
  isRecommendedLoading: boolean
  isRecommendedError: boolean
  /** True when the supervisee's needs include a non-MD supervision type. */
  showSupervisorsSection: boolean
  /** Student (preceptee): the supervisors section is relabeled for preceptors. */
  isPreceptee?: boolean
  /** Medical Director recommendations — separate section, shown only for MD needs. */
  showMedicalDirectorsSection: boolean
  recommendedMedicalDirectors: RecommendedSupervisorApiItem[]
  isRecommendedMdLoading: boolean
  isRecommendedMdError: boolean
  /** Full supervisee profile — undefined while loading, null on error/not-found */
  superviseeProfile: SuperviseeProfileData | null | undefined
  isProfileLoading: boolean
  isProfileError: boolean
  onEditProfileClick: () => void
}

export function SuperviseeDashboardContent({
  user,
  completion,
  allHires,
  totalHiresCount,
  pendingHires,
  upcomingSessions,
  isUpcomingSessionsLoading,
  isUpcomingSessionsError,
  onRetryUpcomingSessions,
  isHiresError,
  recommendedSupervisors,
  totalRecommendedCount,
  isRecommendedLoading,
  isRecommendedError,
  showSupervisorsSection,
  isPreceptee = false,
  showMedicalDirectorsSection,
  recommendedMedicalDirectors,
  isRecommendedMdLoading,
  isRecommendedMdError,
  superviseeProfile,
  isProfileLoading,
  isProfileError,
  onEditProfileClick,
}: SuperviseeDashboardContentProps) {
  return (
    <div className="space-y-6">
      {user && (
        <SuperviseeDashboardHeader
          user={user}
          completion={completion}
          emailVerified={superviseeProfile?.user.emailVerified ?? user.emailVerified ?? false}
        />
      )}

      <SuperviseeDashboardActionNeeded hires={allHires} />

      <SuperviseeDashboardSummaryCards
        pendingCount={pendingHires.length}
        supervisorCount={totalRecommendedCount}
        upcomingSessionsCount={upcomingSessions.length}
        isUpcomingSessionsLoading={isUpcomingSessionsLoading}
      />

      {/* My Profile (40%) | Goals & Progress + Your Activity stacked (60%) */}
      <div className="grid items-stretch gap-4 lg:grid-cols-5">
        <div className="flex flex-col lg:col-span-2">
          {isProfileLoading && <SuperviseeDashboardProfileDetailsSkeleton />}
          {isProfileError && <SuperviseeDashboardProfileDetailsError />}
          {!isProfileLoading && !isProfileError && superviseeProfile && (
            <SuperviseeDashboardProfileDetails
              profile={superviseeProfile}
              onEditClick={onEditProfileClick}
            />
          )}
        </div>
        {user && (
          <div className="flex flex-col gap-4 lg:col-span-3">
            <SuperviseeDashboardGoalsProgressCard
              user={user}
              allHires={allHires}
              superviseeProfile={superviseeProfile}
            />
            <SuperviseeDashboardActivityCard
              user={user}
              completion={completion}
              allHires={allHires}
              totalHiresCount={totalHiresCount}
              superviseeProfile={superviseeProfile}
            />
          </div>
        )}
      </div>

      {/* Upcoming Sessions — full width */}
      <SuperviseeDashboardUpcomingSessionsCard
        isPreceptee={isPreceptee}
        sessions={upcomingSessions}
        isLoading={isUpcomingSessionsLoading}
        isError={isUpcomingSessionsError}
        onRetry={onRetryUpcomingSessions}
      />

      {/* Recommended sections (3/5) + Active Requests (2/5). Supervisors and
          Medical Directors are separate products, so each gets its own card,
          shown only when the supervisee's needs call for it. */}
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="flex flex-col gap-4 lg:col-span-3">
          {showSupervisorsSection && (
            <SuperviseeDashboardRecommendedSupervisors
              supervisors={recommendedSupervisors}
              isLoading={isRecommendedLoading}
              isError={isRecommendedError}
              title={isPreceptee ? 'Recommended Preceptors' : 'Recommended Supervisors'}
              {...(isPreceptee && {
                subtitle: 'Based on your program and rotation needs',
                browseHref: '/find-preceptors',
                browseLabel: 'Browse all preceptors →',
                emptyMessage: 'No preceptors available right now.',
              })}
            />
          )}
          {showMedicalDirectorsSection && (
            <SuperviseeDashboardRecommendedSupervisors
              supervisors={recommendedMedicalDirectors}
              isLoading={isRecommendedMdLoading}
              isError={isRecommendedMdError}
              title="Recommended Medical Directors"
              subtitle="Based on your medical director need"
              browseHref="/find-medical-directors"
              browseLabel="Browse all medical directors →"
              emptyMessage="No medical directors available right now."
            />
          )}
        </div>
        <div className="lg:col-span-2">
          <SuperviseeDashboardActiveRequests
            hires={pendingHires}
            isError={isHiresError}
            isPreceptee={isPreceptee}
          />
        </div>
      </div>

      <SuperviseeDashboardNeedHelp />
    </div>
  )
}
