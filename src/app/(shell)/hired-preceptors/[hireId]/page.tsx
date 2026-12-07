import { Suspense } from 'react'

import { HireWorkroomPage } from '@/components/HireWorkroom'
import { SuperviseeRouteGuard } from '@/components/Layout/SuperviseeRouteGuard'

interface PreceptorWorkroomRouteProps {
  params: Promise<{ hireId: string }>
}

export const metadata = {
  title: 'Workroom | Find A Supervisor',
  description:
    'Your rotation with this preceptor: overview, timesheet, billing, messages, and agreement details.',
}

export default async function PreceptorWorkroomRoute({ params }: PreceptorWorkroomRouteProps) {
  const { hireId } = await params

  // Suspense: the workroom reads ?tab= via useSearchParams.
  return (
    <SuperviseeRouteGuard>
      <Suspense fallback={null}>
        <HireWorkroomPage hireId={hireId} listPath="/hired-preceptors" />
      </Suspense>
    </SuperviseeRouteGuard>
  )
}
