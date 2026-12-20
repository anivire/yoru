import { useInfiniteQuery } from '@tanstack/react-query'
import { Button, EmptyState, Skeleton, cn } from '@yoru/ui'
import { useTranslation } from 'react-i18next'
import { useLocation, useParams } from 'react-router'
import { AnimeCard, GLASS_CHIP, PosterGrid } from '../components/anime-cards'
import { Page } from '../components/app-shell'
import { type Crumb, Breadcrumbs } from '../components/breadcrumbs'
import { LinkChips, ServiceLinkChips } from '../components/service-links'
import { PosterGridSkeleton, TextLine } from '../components/skeletons'
import { StudioLogo } from '../components/studio-logo'
import { api } from '../lib/api'
import { useListMarks } from '../lib/queries'
import { useDocumentTitle } from '../lib/title'

const HEADER_FRAME = 'page-frame px-4 pb-10 pt-4 sm:px-6 sm:pt-(--page-top,2rem)'
const LOGO_CLASS = 'size-28 rounded-2xl text-5xl sm:size-36'

export function StudioPage() {
  const { t } = useTranslation()
  const id = Number(useParams().id?.split('-')[0])
  const from = (useLocation().state as { from?: Crumb } | null)?.from
  const studio = useInfiniteQuery({
    queryKey: ['studio', id],
    queryFn: ({ pageParam }) => api.studio(id, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.hasNextPage ? pages.length + 1 : undefined),
    staleTime: 60 * 60_000,
    retry: false,
  })
  const first = studio.data?.pages[0]
  const items = [...new Map((studio.data?.pages.flatMap((p) => p.items) ?? []).map((a) => [a.malId, a])).values()]
  const marks = useListMarks()
  useDocumentTitle(first?.studio.name)

  if (studio.isPending) {
    return (
      <>
        <div className={HEADER_FRAME}>
          <TextLine className="mb-4 h-8 text-[0.8125rem]" bar="w-56" />
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start sm:gap-6">
            <Skeleton className={LOGO_CLASS} />
            <div className="flex w-full flex-1 flex-col items-center gap-3 sm:items-start">
              <TextLine className="w-full justify-center text-2xl font-semibold sm:justify-start sm:text-4xl" bar="w-1/3" />
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-8 w-28 rounded-md" />
            </div>
          </div>
        </div>
        <Page>
          <PosterGridSkeleton />
        </Page>
      </>
    )
  }
  if (studio.isError || !first) {
    return (
      <Page>
        <EmptyState mood="error" title={t('studio.notFound')} />
      </Page>
    )
  }

  return (
    <>
      <div className={HEADER_FRAME}>
        <Breadcrumbs items={[{ label: t('nav.home'), to: '/' }, ...(from ? [from] : []), { label: t('studio.title') }, { label: first.studio.name }]} className="mb-4 h-8" />
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start sm:gap-6">
          <StudioLogo studio={first.studio} className={LOGO_CLASS} />
          <div className="flex w-full min-w-0 flex-1 flex-col items-center gap-3 text-center sm:items-stretch sm:text-left">
            <h1 className="line-clamp-2 text-2xl font-semibold tracking-tight sm:text-4xl">{first.studio.name}</h1>
            <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
              <span className={cn('inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium', GLASS_CHIP)}>{t('studio.title')}</span>
            </div>
            <LinkChips>
              <ServiceLinkChips links={first.links} />
            </LinkChips>
          </div>
        </div>
      </div>
      <Page>
        {items.length ? (
          <PosterGrid fullRows={studio.hasNextPage}>
            {items.map((a) => (
              <AnimeCard key={a.malId} anime={a} mark={marks?.[a.malId]} />
            ))}
          </PosterGrid>
        ) : (
          <p className="text-sm text-muted-foreground">{t('studio.noTitles')}</p>
        )}
        {studio.hasNextPage ? (
          <div className="mt-8 flex justify-center">
            <Button variant="secondary" loading={studio.isFetchingNextPage} onClick={() => studio.fetchNextPage()}>
              {t('search.more')}
            </Button>
          </div>
        ) : null}
      </Page>
    </>
  )
}
