import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { EXPORT_FORMATS, FAVORITE_FILTER, LIST_STATUSES, type ListStatus } from '@yoru/shared'
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, EmptyState, Segmented } from '@yoru/ui'
import { RiDownload2Fill, RiFileDownloadFill } from '@remixicon/react'
import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimeCard, PosterGrid, WatchingCard } from '../components/anime-cards'
import { ListTableSkeleton, PosterGridSkeleton } from '../components/skeletons'
import { Page, PageHeader, ShowMoreButton } from '../components/app-shell'
import { ShareButton } from '../components/share-list'
import { api } from '../lib/api'
import { exportFormatName } from '../lib/format'
import { keys } from '../lib/queries'
import { TLink } from '../components/transition-link'
import { useDocumentTitle } from '../lib/title'
import { useSaveExport } from '../lib/save-export'
import { ListFilterBar, useListParams } from '../components/list-filters'
import { ListTable, ViewToggle, useListView } from '../components/list-table'

const PAGE_SIZE = 48

export function ListsPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('lists.title'))
  const { status: rawStatus, filters, set } = useListParams()
  const status = rawStatus as ListStatus | 'all'
  const [view, setView] = useListView()
  const saveFile = useSaveExport()
  const query = useInfiniteQuery({
    queryKey: keys.list(filters),
    queryFn: ({ pageParam }) => api.list({ ...filters, offset: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.offset + last.items.length < last.total ? last.offset + last.items.length : undefined),
    placeholderData: keepPreviousData,
  })
  const { isPending, hasNextPage, isFetchNextPageError, isFetchingNextPage, fetchNextPage } = query
  const first = query.data?.pages[0]
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data])
  const years = first?.facets.years ?? []
  const types = first?.facets.types ?? []
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasNextPage || isFetchNextPageError) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !isFetchingNextPage) void fetchNextPage()
      },
      { rootMargin: '800px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchNextPageError, isFetchingNextPage, fetchNextPage, items.length])

  return (
    <Page>
      <PageHeader
        title={t('lists.title')}
        description={t('lists.description')}
        actions={
          <>
            <ShareButton kind="list" />
            <Button asChild variant="secondary" size="sm">
              <TLink to="/settings/import">
                <RiDownload2Fill />
                {t('lists.import')}
              </TLink>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" size="sm">
                  <RiFileDownloadFill />
                  {t('lists.export')}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {EXPORT_FORMATS.map((f) => (
                  <DropdownMenuItem key={f} onSelect={() => saveFile(f)}>
                    <RiFileDownloadFill />
                    {exportFormatName(f)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      <Segmented
        className="[&_button]:h-9"
        value={status}
        onChange={(v) => set('status', v)}
        options={[
          { value: 'all', label: t('common.all'), count: first?.counts.all },
          { value: FAVORITE_FILTER, label: t('lists.favorite'), count: first?.counts.favorite },
          ...LIST_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`), count: first?.counts.byStatus[s] })),
        ]}
      />

      <ListFilterBar filters={filters} set={set} years={years} types={types}>
        <ViewToggle view={view} onChange={setView} />
      </ListFilterBar>

      {isPending ? (
        view === 'table' ? (
          <ListTableSkeleton />
        ) : (
          <PosterGridSkeleton />
        )
      ) : !query.data ? (
        <EmptyState mood="error" title={t('common.error')} description={query.error?.message} action={<Button onClick={() => query.refetch()}>{t('common.retry')}</Button>} />
      ) : !items.length ? (
        <EmptyState mood="sleepy" title={t('lists.empty')} />
      ) : view === 'table' ? (
        <ListTable items={items} />
      ) : (
        <PosterGrid fullRows={hasNextPage}>
          {items.map((e) =>
            rawStatus === 'watching' || rawStatus === 'rewatching' ? (
              <WatchingCard key={e.malId} anime={e.anime} status={e.status} progress={e.progress} rewatches={e.rewatches} favorite={e.favorite} userScore={e.score} coloredScore />
            ) : (
              <AnimeCard
                key={e.malId}
                anime={e.anime}
                progress={e.progress}
                status={e.status}
                rewatches={e.rewatches}
                favorite={e.favorite}
                userScore={e.score}
                coloredScore
              />
            ),
          )}
        </PosterGrid>
      )}
      {hasNextPage ? (
        <div ref={sentinel} className="mt-6">
          {isFetchingNextPage ? view === 'table' ? <ListTableSkeleton rows={4} /> : <PosterGridSkeleton count={6} /> : isFetchNextPageError ? <ShowMoreButton className="mt-0" onClick={() => fetchNextPage()} /> : <div className="h-px" />}
        </div>
      ) : null}
    </Page>
  )
}
