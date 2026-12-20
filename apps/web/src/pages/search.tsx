import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { ANIME_TYPES, SEARCH_FEATURES, type SearchFeature } from '@yoru/shared'
import { Button, EmptyState, Image, Input, Select, cn } from '@yoru/ui'
import { RiBroadcastFill, RiCloseFill, RiSearchFill as SearchIcon, RiSortDesc, RiTvFill } from '@remixicon/react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { AnimeCard, PosterGrid, Rail } from '../components/anime-cards'
import type { Crumb } from '../components/breadcrumbs'
import { PosterGridSkeleton } from '../components/skeletons'
import { RandomWheel } from '../components/random-anime'
import { StudioLogo, studioKey, useStudios } from '../components/studio-logo'
import { TLink } from '../components/transition-link'
import { seiyuuPath, studioPath } from '../lib/anime-title'
import { Page, PageHeader } from '../components/app-shell'
import { api } from '../lib/api'
import { useListMarks } from '../lib/queries'
import { useDocumentTitle } from '../lib/title'

const ANY = '__any'
const ORDERS = ['popularity', 'score', 'start_date', 'title', 'members'] as const
const STATUSES = ['airing', 'complete', 'upcoming'] as const
const TAG_LIMIT = 16
const STUDIO_LIMIT = 16

function RailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-xl font-semibold tracking-tight">{title}</h2>
      <Rail size="poster">{children}</Rail>
    </section>
  )
}

function TileLink({ to, from, label, children }: { to: string; from: Crumb; label: string; children: ReactNode }) {
  return (
    <TLink to={to} state={{ from }} className="group flex shrink-0 flex-col gap-2">
      <div className="overflow-hidden rounded-xl transition-[filter] duration-200 group-hover:brightness-110">{children}</div>
      <div className="line-clamp-2 px-0.5 text-sm font-medium leading-snug transition-colors group-hover:text-accent">{label}</div>
    </TLink>
  )
}

function useStudioMatches(q: string) {
  const { list } = useStudios()
  const popular = useQuery({ queryKey: ['studios', 'popular'], queryFn: api.popularStudios, staleTime: Infinity, enabled: !q })
  const key = studioKey(q)
  if (!q) return popular.data ?? []
  if (key.length < 2) return []
  const rank = (name: string) => {
    const k = studioKey(name)
    return k === key ? 0 : k.startsWith(key) ? 1 : 2
  }
  return list
    .filter((s) => studioKey(s.name).includes(key))
    .sort((a, b) => rank(a.name) - rank(b.name) || Number(!a.imageUrl) - Number(!b.imageUrl))
    .slice(0, STUDIO_LIMIT)
}

function SearchExtras({ q }: { q: string }) {
  const { t } = useTranslation()
  const studios = useStudioMatches(q)
  const people = useQuery({ queryKey: ['people', q], queryFn: () => api.people(q), staleTime: 60 * 60_000, enabled: q.length >= 2 })
  const from = { label: t('search.title'), to: q ? `/search?q=${encodeURIComponent(q)}` : '/search' }
  return (
    <>
      {q && people.data?.length ? (
        <RailSection title={t('search.seiyuu')}>
          {people.data.map((p) => (
            <TileLink key={p.id} to={seiyuuPath(p.id, p.name)} from={from} label={p.name}>
              <div className="aspect-[3/4] bg-muted">{p.imageUrl ? <Image src={p.imageUrl} alt="" loading="lazy" fallback className="size-full object-cover" /> : null}</div>
            </TileLink>
          ))}
        </RailSection>
      ) : null}
      {studios.length ? (
        <RailSection title={t('search.studios')}>
          {studios.map((s) => (
            <TileLink key={s.id} to={studioPath(s.id, s.name)} from={from} label={s.name}>
              <StudioLogo studio={s} className="aspect-[4/3] w-full rounded-none text-4xl [&_img]:p-[16%]" />
            </TileLink>
          ))}
        </RailSection>
      ) : null}
    </>
  )
}

export function SearchPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  useDocumentTitle(q ? `${q} · ${t('search.title')}` : t('search.title'))
  const [input, setInput] = useState(q)
  const filters = {
    type: params.get('type') ?? undefined,
    status: params.get('status') ?? undefined,
    genres: params.get('genres') ?? undefined,
    order_by: params.get('order_by') ?? undefined,
  }

  const [syncedQ, setSyncedQ] = useState(q)
  if (q !== syncedQ) {
    setSyncedQ(q)
    if (q !== input.trim()) setInput(q)
  }
  const debounce = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(debounce.current), [])
  const changeInput = (value: string) => {
    setInput(value)
    window.clearTimeout(debounce.current)
    debounce.current = window.setTimeout(() => {
      setParams(
        (prev) => {
          if (value.trim() === (prev.get('q') ?? '')) return prev
          const next = new URLSearchParams(prev)
          if (value.trim()) next.set('q', value.trim())
          else next.delete('q')
          return next
        },
        { replace: true },
      )
    }, 400)
  }

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value === ANY) next.delete(key)
    else next.set(key, value)
    if (key === 'order_by' && value !== ANY) next.set('sort', value === 'title' ? 'asc' : 'desc')
    if (key === 'order_by' && value === ANY) next.delete('sort')
    setParams(next, { replace: true })
  }

  const genres = useQuery({ queryKey: ['genres'], queryFn: api.genres, staleTime: Infinity })
  const results = useInfiniteQuery({
    queryKey: ['search', q, filters, params.get('sort')],
    queryFn: ({ pageParam }) => api.search({ q, ...filters, sort: params.get('sort') ?? undefined, page: pageParam }),
    staleTime: 5 * 60_000,
    initialPageParam: 1,
    getNextPageParam: (last) => (last.pagination.hasNextPage ? last.pagination.page + 1 : undefined),
  })

  const statuses = useListMarks()
  const items = [...new Map((results.data?.pages.flatMap((p) => p.items) ?? []).map((a) => [a.malId, a])).values()]
  const filtered = Object.values(filters).some(Boolean)
  const features: readonly SearchFeature[] = results.data?.pages[0]?.features ?? SEARCH_FEATURES
  const randomParams = q || filtered || !features.includes('sort') ? { q, ...filters, sort: params.get('sort') ?? undefined } : { order_by: 'members', sort: 'desc' }
  const [allTags, setAllTags] = useState(false)
  const selectedGenres = (filters.genres ?? '').split(',').filter(Boolean)
  const tags = genres.data ?? []
  const visibleTags = allTags ? tags : tags.filter((g, i) => i < TAG_LIMIT || selectedGenres.includes(String(g.id)))
  const toggleGenre = (id: string) => {
    const next = new Set(selectedGenres)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setFilter('genres', next.size ? [...next].join(',') : ANY)
  }

  return (
    <Page>
      <PageHeader title={t('search.title')} />
      <div className="mb-8 flex flex-col gap-3">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
          <Input value={input} onChange={(e) => changeInput(e.target.value)} placeholder={t('search.placeholder')} className="h-11 rounded-xl pl-10 text-[0.9375rem]" autoFocus />
          {input ? (
            <button type="button" onClick={() => changeInput('')} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-subtle-foreground hover:text-foreground">
              <RiCloseFill className="size-4" />
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-3">
          <Select
            className="h-11 w-44 rounded-xl px-3.5"
            icon={<RiTvFill />}
            value={filters.type ?? ANY}
            onValueChange={(v) => setFilter('type', v)}
            options={[{ value: ANY, label: `${t('search.type')}: ${t('common.any')}` }, ...ANIME_TYPES.slice(0, 6).map((v) => ({ value: v, label: t(`type.${v}`) }))]}
          />
          <Select
            className="h-11 w-48 rounded-xl px-3.5"
            icon={<RiBroadcastFill />}
            value={filters.status ?? ANY}
            onValueChange={(v) => setFilter('status', v)}
            options={[{ value: ANY, label: `${t('search.status')}: ${t('common.any')}` }, ...STATUSES.filter((v) => features.includes('upcoming') || v !== 'upcoming').map((v) => ({ value: v, label: t(`airing.${v}`) }))]}
          />
          {!features.includes('sort') ? null : (
            <Select
              className="h-11 w-60 rounded-xl px-3.5"
              icon={<RiSortDesc />}
              value={filters.order_by ?? ANY}
              onValueChange={(v) => setFilter('order_by', v)}
              prefix={t('search.order')}
              options={[{ value: ANY, label: t('common.any') }, ...ORDERS.map((v) => ({ value: v, label: t(`order.${v}`) }))]}
            />
          )}
          {filtered ? (
            <Button variant="ghost" className="h-11 rounded-xl px-3.5" onClick={() => setParams(q ? { q } : {}, { replace: true })}>
              <RiCloseFill />
              {t('common.all')}
            </Button>
          ) : null}
          <div className="flex gap-3 sm:ml-auto">
            <RandomWheel params={randomParams} />
          </div>
        </div>
        {tags.length ? (
          <div className="flex flex-wrap gap-1.5">
            {visibleTags.map((g) => {
              const active = selectedGenres.includes(String(g.id))
              return (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleGenre(String(g.id))}
                  className={cn(
                    'inline-flex h-7 cursor-pointer items-center rounded-full px-3 text-[0.8125rem] font-medium transition-colors',
                    active ? 'bg-accent text-accent-foreground' : 'bg-field text-muted-foreground hover:bg-field-hover hover:text-foreground',
                  )}
                >
                  {g.name}
                </button>
              )
            })}
            {tags.length > TAG_LIMIT ? (
              <button type="button" onClick={() => setAllTags(!allTags)} className="inline-flex h-7 cursor-pointer items-center px-2 text-[0.8125rem] font-medium text-subtle-foreground hover:text-foreground">
                {allTags ? t('search.lessTags') : t('search.moreTags', { count: tags.length - TAG_LIMIT })}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {filtered ? null : <SearchExtras q={q} />}

      <h2 className="mb-4 text-xl font-semibold tracking-tight">{q || filtered ? t('search.results') : t('search.seasonNow')}</h2>

      {results.isPending ? (
        <PosterGridSkeleton />
      ) : results.isError ? (
        <EmptyState mood="error" title={t('common.error')} description={results.error.message} action={<Button onClick={() => results.refetch()}>{t('common.retry')}</Button>} />
      ) : !items.length ? (
        <EmptyState title={t('search.nothing')} description={t('search.nothingHint')} />
      ) : (
        <>
          <PosterGrid fullRows={results.hasNextPage}>
            {items.map((a) => (
              <AnimeCard key={a.malId} anime={a} mark={statuses?.[a.malId]} />
            ))}
          </PosterGrid>
          {results.hasNextPage ? (
            <div className="mt-8 flex justify-center">
              <Button variant="secondary" loading={results.isFetchingNextPage} onClick={() => results.fetchNextPage()}>
                {t('search.more')}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </Page>
  )
}
