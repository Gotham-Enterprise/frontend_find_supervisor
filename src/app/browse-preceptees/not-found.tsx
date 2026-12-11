import { NotFoundContent } from '@/components/NotFoundContent'
import { BROWSE_PRECEPTEES_PATH } from '@/lib/seo/routes'

export const metadata = {
  title: 'Page Not Found',
}

/**
 * 404 boundary for the /browse-preceptees pSEO pages — invalid state slugs
 * land here via notFound(), keeping the segment's header/footer and offering
 * a way back to the preceptee browse.
 */
export default function BrowsePrecepteesNotFound() {
  // The /browse-preceptees layout already renders the full PublicHeader, so
  // the content is embedded (standalone would duplicate the header).
  return (
    <NotFoundContent
      secondaryLink={{ href: BROWSE_PRECEPTEES_PATH, label: 'Browse Preceptees' }}
      standalone={false}
    />
  )
}
