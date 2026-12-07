'use client'

import { AlertCircle, Briefcase, ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

import {
  type HireListGroupFilter,
  HireListHeader,
  HireListNoResults,
  HireListToolbar,
  useDebouncedValue,
  useHireListView,
} from '@/components/HireList/HireListToolbar'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useHiresList, useMyReviews } from '@/lib/hooks'
import { workroomHref } from '@/lib/utils/hire-workroom'
import type { Review } from '@/types/review'

import { HireRequestCard } from './HireRequestCard'

const PAGE_SIZE = 10

// ─── Loading skeleton ──────────────────────────────────────────────────────────

function HiredSupervisorsCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <Card key={i} className="gap-0 overflow-hidden rounded-xl py-0 shadow-sm">
          <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5">
            <div className="flex min-w-0 flex-1 gap-3">
              <Skeleton className="mt-0.5 size-11 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-4 w-40 max-w-full" />
                <Skeleton className="h-3 w-full max-w-[14rem]" />
                <Skeleton className="mt-2 h-5 w-20 rounded-md" />
              </div>
            </div>
            <div className="flex shrink-0 self-start">
              <Skeleton className="size-8 rounded-md" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border/50 px-5 py-4">
            {Array.from({ length: 4 }).map((__, j) => (
              <div key={j} className="space-y-1.5">
                <Skeleton className="h-2.5 w-14" />
                <Skeleton className="h-4 w-full max-w-[9rem]" />
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  )
}

// ─── Empty state ───────────────────────────────────────────────────────────────

function HiredSupervisorsEmpty({
  isMedicalDirectors = false,
  isPreceptors = false,
}: {
  isMedicalDirectors?: boolean
  isPreceptors?: boolean
}) {
  if (isPreceptors) {
    return (
      <Card className="border-dashed shadow-sm">
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-primary/10">
            <Briefcase className="size-7 text-primary" aria-hidden />
          </div>
          <p className="text-base font-semibold text-foreground">No hired preceptors yet</p>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-foreground/80">
            Browse available preceptors and send a rotation request to get started.
          </p>
          <Link
            href="/find-preceptors"
            className={buttonVariants({ size: 'default', className: 'mt-6' })}
          >
            Find a Preceptor
          </Link>
        </div>
      </Card>
    )
  }
  return (
    <Card className="border-dashed shadow-sm">
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-primary/10">
          <Briefcase className="size-7 text-primary" aria-hidden />
        </div>
        <p className="text-base font-semibold text-foreground">
          {isMedicalDirectors ? 'No hired medical directors yet' : 'No hired supervisors yet'}
        </p>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-foreground/80">
          {isMedicalDirectors
            ? 'Browse available medical directors and send a hire request to get started.'
            : 'Browse available supervisors and send a hire request to get started.'}
        </p>
        <Link
          href={isMedicalDirectors ? '/find-medical-directors' : '/find-supervisors'}
          className={buttonVariants({ size: 'default', className: 'mt-6' })}
        >
          {isMedicalDirectors ? 'Find a Medical Director' : 'Find a Supervisor'}
        </Link>
      </div>
    </Card>
  )
}

// ─── Error state ───────────────────────────────────────────────────────────────

function HiredSupervisorsError() {
  return (
    <Card className="border-destructive/25 bg-destructive/5 shadow-sm">
      <div className="flex flex-col items-center justify-center py-14 text-center">
        <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-destructive/10">
          <AlertCircle className="size-7 text-destructive" aria-hidden />
        </div>
        <p className="text-base font-semibold text-foreground">Failed to load hired supervisors</p>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-foreground/80">
          Something went wrong. Please refresh the page to try again.
        </p>
      </div>
    </Card>
  )
}

// ─── Pagination controls ───────────────────────────────────────────────────────

interface PaginationProps {
  currentPage: number
  totalPages: number
  totalCount: number
  pageSize: number
  onPageChange: (page: number) => void
}

function Pagination({
  currentPage,
  totalPages,
  totalCount,
  pageSize,
  onPageChange,
}: PaginationProps) {
  const from = (currentPage - 1) * pageSize + 1
  const to = Math.min(currentPage * pageSize, totalCount)

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-sm font-medium text-foreground">
        Showing {from}–{to} of {totalCount} result{totalCount !== 1 ? 's' : ''}
      </span>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          className="h-8 w-8 p-0"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="size-4" />
        </Button>
        <span className="min-w-[4rem] text-center text-sm font-medium tabular-nums text-foreground">
          {currentPage} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          className="h-8 w-8 p-0"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  )
}

// ─── Page ──────────────────────────────────────────────────────────────────────

interface HiredSupervisorsPageProps {
  /** 'medical-directors' renders Hired Medical Directors; 'preceptors' renders Hired Preceptors. */
  mode?: 'supervisors' | 'medical-directors' | 'preceptors'
}

export function HiredSupervisorsPage({ mode = 'supervisors' }: HiredSupervisorsPageProps) {
  const isMedicalDirectors = mode === 'medical-directors'
  const isPreceptors = mode === 'preceptors'
  // Older notifications and emails link to ?sessions=, ?billing= or ?hire=<hireId>;
  // these now live in the hire's workroom (Timesheet or Billing tab, or the
  // agreement opened for review).
  const router = useRouter()
  const searchParams = useSearchParams()
  const sessionsLinkId = searchParams.get('sessions')
  const billingLinkId = searchParams.get('billing')
  const hireLinkId = searchParams.get('hire')
  // `&period=<id>` on a billing link lands on that month in the workroom.
  const periodLinkId = searchParams.get('period')
  useEffect(() => {
    const listPath = isMedicalDirectors
      ? '/hired-medical-directors'
      : isPreceptors
        ? '/hired-preceptors'
        : '/hired-supervisors'
    if (sessionsLinkId) router.replace(workroomHref(sessionsLinkId, 'timesheet', listPath))
    else if (billingLinkId)
      router.replace(
        `${workroomHref(billingLinkId, 'billing', listPath)}${periodLinkId ? `&period=${encodeURIComponent(periodLinkId)}` : ''}`,
      )
    else if (hireLinkId)
      router.replace(`${workroomHref(hireLinkId, undefined, listPath)}?agreement=review`)
  }, [
    isMedicalDirectors,
    isPreceptors,
    sessionsLinkId,
    billingLinkId,
    hireLinkId,
    periodLinkId,
    router,
  ])
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState<HireListGroupFilter>('all')
  const [view, setView] = useHireListView(
    isMedicalDirectors ? 'hired-medical-directors:view' : 'hired-supervisors:view',
  )
  const debouncedSearch = useDebouncedValue(search)
  const { data, isLoading, isError } = useHiresList(
    page,
    PAGE_SIZE,
    undefined,
    isMedicalDirectors ? 'medicalDirectors' : isPreceptors ? 'preceptors' : 'supervisors',
    { search: debouncedSearch, group: group === 'all' ? undefined : group },
  )
  const hasFilters = debouncedSearch.trim() !== '' || group !== 'all'

  function handleSearchChange(value: string) {
    setSearch(value)
    setPage(1)
  }

  function handleGroupChange(next: HireListGroupFilter) {
    setGroup(next)
    setPage(1)
  }

  function clearFilters() {
    setSearch('')
    setGroup('all')
    setPage(1)
  }
  const { data: reviewsData } = useMyReviews(0)

  const items = data?.items ?? []
  const totalCount = data?.totalCount ?? 0
  const totalPages = data?.totalPages ?? 1

  // Build a hireId → Review map so each card can check its review status in O(1)
  const reviewsByHireId = new Map<string, Review>(
    (reviewsData?.items ?? [])
      .filter((r): r is Review & { hireId: string } => r.hireId !== null)
      .map((r) => [r.hireId, r]),
  )

  return (
    <div className="space-y-8">
      <p className="text-base leading-relaxed text-muted-foreground">
        {isPreceptors
          ? "Every preceptor you've asked to host your rotation is listed here. Each card shows format, fee, and current status. Open the menu to view a preceptor's profile, see full request details, or take other actions."
          : "Everyone you've asked to supervise you is listed here. Each card shows format, fee, and current status. Open the menu to view a supervisor's profile, see full request details, or take other actions."}
      </p>

      <HireListToolbar
        search={search}
        onSearchChange={handleSearchChange}
        searchPlaceholder={
          isMedicalDirectors
            ? 'Search medical directors by name'
            : isPreceptors
              ? 'Search preceptors by name'
              : 'Search supervisors by name'
        }
        group={group}
        onGroupChange={handleGroupChange}
        view={view}
        onViewChange={setView}
        groupLabel={
          isMedicalDirectors
            ? 'Filter medical directors by status'
            : isPreceptors
              ? 'Filter preceptors by status'
              : 'Filter supervisors by status'
        }
      />

      {isLoading ? (
        <HiredSupervisorsCardsSkeleton />
      ) : isError ? (
        <HiredSupervisorsError />
      ) : items.length === 0 ? (
        hasFilters ? (
          <HireListNoResults onClear={clearFilters} />
        ) : (
          <HiredSupervisorsEmpty
            isMedicalDirectors={isMedicalDirectors}
            isPreceptors={isPreceptors}
          />
        )
      ) : (
        <>
          {view === 'list' ? (
            <Card className="gap-0 divide-y divide-border/60 overflow-hidden rounded-xl py-0 shadow-sm">
              <HireListHeader detailLabel="Fee" dateLabel="Requested" />
              {items.map((hire) => (
                <HireRequestCard
                  key={hire.id}
                  hire={hire}
                  existingReview={reviewsByHireId.get(hire.id)}
                  isMedicalDirectors={isMedicalDirectors}
                  isPreceptors={isPreceptors}
                  layout="list"
                />
              ))}
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {items.map((hire) => (
                <HireRequestCard
                  key={hire.id}
                  hire={hire}
                  existingReview={reviewsByHireId.get(hire.id)}
                  isMedicalDirectors={isMedicalDirectors}
                  isPreceptors={isPreceptors}
                />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalCount={totalCount}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          )}
        </>
      )}
    </div>
  )
}
