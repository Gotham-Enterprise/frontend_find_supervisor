'use client'

import { ChevronDown, CircleUser, LogOut, Settings } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'

import { MessageBell } from '@/components/messages'
import { NotificationBell } from '@/components/notifications'
import {
  DropdownMenuItem,
  DropdownMenuPopup,
  DropdownMenuPortal,
  DropdownMenuPositioner,
  DropdownMenuRoot,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { isSupervisorRole } from '@/lib/auth/roles'
import { useLogout, useUser } from '@/lib/hooks'
import { useSuperviseeProfile } from '@/lib/hooks/useSuperviseeProfile'
import { useSupervisorProfile } from '@/lib/hooks/useSupervisorProfile'
import { isMedicalDirectorType, isPreceptorType } from '@/lib/utils/supervisee-eligibility'

/**
 * Route-to-title map for the topbar page title.
 * Prefix matching is used for dynamic segments (e.g. /find-supervisors/[id]).
 */
const PAGE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: '/my-profile', title: 'My Profile' },
  { prefix: '/dashboard', title: 'Dashboard' },
  { prefix: '/find-supervisors', title: 'Find Supervisors' },
  { prefix: '/find-medical-directors', title: 'Find Medical Directors' },
  { prefix: '/find-preceptors', title: 'Find Preceptors' },
  { prefix: '/find-supervisees', title: 'Find Supervisees' },
  { prefix: '/supervisees', title: 'My Supervisees' },
  { prefix: '/preceptees', title: 'My Preceptees' },
  { prefix: '/medical-director-clients', title: 'Medical Director Clients' },
  { prefix: '/hired-supervisors', title: 'Hired Supervisors' },
  { prefix: '/hired-medical-directors', title: 'Hired Medical Directors' },
  { prefix: '/hired-preceptors', title: 'Hired Preceptors' },
  { prefix: '/supervision-requests', title: 'Supervision Requests' },
  { prefix: '/connections/received', title: 'Connection Requests' },
  { prefix: '/connections/sent', title: 'Sent Connections' },
  { prefix: '/billing', title: 'Billing' },
  { prefix: '/messages', title: 'Messages' },
  { prefix: '/settings', title: 'Settings' },
  { prefix: '/reviews', title: 'My Reviews' },
  { prefix: '/faq', title: 'FAQ' },
  { prefix: '/verification-guide', title: 'Verification Guide' },
  { prefix: '/user', title: 'User Profile' },
]

function resolvePageTitle(pathname: string): string {
  const match = PAGE_TITLES.find(
    ({ prefix }) => pathname === prefix || pathname.startsWith(prefix + '/'),
  )
  return match?.title ?? 'Dashboard'
}

function getInitials(name: string | null | undefined): string {
  if (!name?.trim()) return '?'
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase() || '?'
}

export function DashboardTopbar() {
  const pathname = usePathname()
  const router = useRouter()
  const { user } = useUser()
  const logout = useLogout()

  const displayName = user?.fullName ?? user?.name ?? ''
  const initials = getInitials(displayName)
  const photoUrl = (user?.profile?.profilePhotoUrl ?? user?.profilePhotoUrl ?? '').trim()
  const [imgError, setImgError] = useState(false)

  // Portal label follows the product the account is on: Medical Directors and
  // Preceptors are "supervisors" in the data model only, students are
  // "supervisees" with a Preceptor need. Falls back to the generic label until
  // the profile loads.
  const isSupervisor = isSupervisorRole(user?.role)
  const { data: supervisorProfile } = useSupervisorProfile(isSupervisor)
  const { data: superviseeProfile } = useSuperviseeProfile(!!user && !isSupervisor)
  const sectionLabel = (() => {
    if (isSupervisor) {
      const name = supervisorProfile?.supervisorType ?? ''
      if (isMedicalDirectorType({ name })) return 'Medical Director Portal'
      if (isPreceptorType({ name })) return 'Preceptor Portal'
      return 'Supervisor Portal'
    }
    const needs = superviseeProfile?.typeOfSupervisorNeeded ?? []
    if (needs.some((name) => isPreceptorType({ name }))) return 'Preceptee Portal'
    return 'Supervisee Portal'
  })()
  // Preceptors and preceptees reuse the supervisor/supervisee pages; only the
  // titles change ("My Preceptees" lives at /supervisees, "Hired Preceptors"
  // at /hired-supervisors).
  const isPreceptorAccount =
    isSupervisor && isPreceptorType({ name: supervisorProfile?.supervisorType ?? '' })
  const isPrecepteeAccount =
    !isSupervisor &&
    (superviseeProfile?.typeOfSupervisorNeeded ?? []).some((name) => isPreceptorType({ name }))
  const pageTitle = (() => {
    const base = resolvePageTitle(pathname)
    if (isPreceptorAccount) {
      if (pathname.startsWith('/find-supervisees')) return 'Browse Preceptees'
      if (pathname.startsWith('/supervision-requests')) return 'Preceptee Requests'
    }
    if (isPrecepteeAccount && pathname.startsWith('/supervision-requests')) {
      return 'Preceptor Requests'
    }
    return base
  })()

  return (
    <header className="flex h-[60px] shrink-0 items-center justify-between border-b border-border bg-white px-8">
      {/* Left: contextual section label + current page title */}
      <div className="flex flex-col gap-0.5">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          {sectionLabel}
        </span>
        <span className="text-[15px] font-semibold leading-none text-foreground">{pageTitle}</span>
      </div>

      {/* Right: notification bell + user avatar/name dropdown */}
      <div className="flex items-center gap-2">
        <MessageBell />
        <NotificationBell />

        {/* User menu */}
        <DropdownMenuRoot>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {photoUrl && !imgError ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photoUrl}
                alt=""
                className="h-7 w-7 rounded-full object-cover"
                onError={() => setImgError(true)}
              />
            ) : (
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground"
                aria-hidden
              >
                {initials}
              </span>
            )}
            <span className="hidden max-w-[140px] truncate sm:block">{displayName}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          </DropdownMenuTrigger>

          <DropdownMenuPortal>
            <DropdownMenuPositioner>
              <DropdownMenuPopup>
                <DropdownMenuItem onClick={() => router.push('/my-profile')}>
                  <CircleUser className="mr-2 h-4 w-4 shrink-0" />
                  My Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push('/settings')}>
                  <Settings className="mr-2 h-4 w-4 shrink-0" />
                  Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  destructive
                  onClick={() => logout.mutate()}
                  disabled={logout.isPending}
                >
                  <LogOut className="mr-2 h-4 w-4 shrink-0" />
                  {logout.isPending ? 'Signing out…' : 'Log out'}
                </DropdownMenuItem>
              </DropdownMenuPopup>
            </DropdownMenuPositioner>
          </DropdownMenuPortal>
        </DropdownMenuRoot>
      </div>
    </header>
  )
}
