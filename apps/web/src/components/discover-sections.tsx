import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { AnimeSummary, RecentItem } from '@yoru/shared'
import { Button, Image, Skeleton, cn } from '@yoru/ui'
import { RiClosedCaptioningFill, RiMicFill, RiPlayLargeFill } from '@remixicon/react'
import { Anime365Mark } from './source-logo'
import { type ReactNode, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimeCard, PosterGrid, Score } from './anime-cards'
import { PageHeader, Section, ShowMoreButton } from './app-shell'
import { HeroBackdrop } from './hero-backdrop'
import { PosterGridSkeleton, SectionTitleSkeleton, TextLine } from './skeletons'
import { api } from '../lib/api'
import { relativeTime, seasonLabel, typeLabel } from '../lib/format'
import { keys } from '../lib/queries'
import { TLink } from './transition-link'
import { AnimeTitle, animePath } from '../lib/anime-title'

const SLIDE_MS = 8000

function useBanner(malId: number | undefined) {
  return useQuery({ queryKey: ['banner', malId], queryFn: () => api.banner(malId!), enabled: Boolean(malId), staleTime: Infinity })
}

function HeroSlides({ items }: { items: AnimeSummary[] }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const current = items[index]!
  const details = useQuery({ queryKey: keys.anime(current.malId), queryFn: () => api.anime(current.malId), staleTime: 10 * 60_000 })
  const banner = useBanner(current.malId)
  const anime = details.data?.anime ?? current
  const synopsis = details.data?.anime.synopsis
  const background = banner.data?.url ?? anime.imageUrl

  useEffect(() => {
    if (paused || items.length < 2) return
    const id = setTimeout(() => setIndex((i) => (i + 1) % items.length), SLIDE_MS)
    return () => clearTimeout(id)
  }, [index, paused, items.length])

  useEffect(() => {
    const next = items[(index + 1) % items.length]
    if (!next) return
    void client
      .fetchQuery({ queryKey: ['banner', next.malId], queryFn: () => api.banner(next.malId), staleTime: Infinity })
      .then((b) => {
        const url = b?.url ?? next.imageUrl
        if (url) new window.Image().src = url
      })
      .catch(() => undefined)
    void client.prefetchQuery({ queryKey: keys.anime(next.malId), queryFn: () => api.anime(next.malId), staleTime: 10 * 60_000 })
  }, [index, items, client])

  const meta = [typeLabel(anime.type), anime.episodes ? `${anime.episodes} ${t('common.episodes')}` : null, seasonLabel(anime)].filter(Boolean)

  return (
    <div
      className="relative isolate -mt-(--header-h) pt-(--header-h)"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <HeroBackdrop src={banner.isPending ? null : (background ?? null)} />
      <div className="page-frame px-4 pb-8 pt-4 sm:px-6 sm:pt-(--page-top,2rem)">
        <div className="mb-4 flex h-8 items-center gap-1.5">
          {items.map((item, i) => (
            <button
              key={item.malId}
              type="button"
              aria-label={item.title}
              onClick={() => setIndex(i)}
              className={cn('h-1 cursor-pointer rounded-full transition-all duration-300', i === index ? 'w-8 bg-foreground' : 'w-4 bg-foreground/25 hover:bg-foreground/50')}
            />
          ))}
        </div>
        <div key={current.malId} className="flex animate-fade items-end gap-6">
          <TLink to={animePath(anime.malId, anime.title)} className="hidden shrink-0 sm:block">
            <div className="aspect-[2/3] w-44 overflow-hidden rounded-xl bg-muted shadow-2xl">
              {anime.imageUrl ? <Image src={anime.imageUrl} alt="" className="h-full w-full object-cover" /> : null}
            </div>
          </TLink>
          <div className="flex min-w-0 max-w-2xl flex-col gap-3">
            <h1 className="line-clamp-2 text-3xl font-semibold tracking-tight sm:text-4xl"><AnimeTitle anime={anime} /></h1>
            {anime.genres.length ? (
              <div className="flex flex-wrap gap-1.5">
                {anime.genres.slice(0, 4).map((g) => (
                  <span key={g} className="inline-flex h-6 items-center rounded-full bg-foreground/10 px-2.5 text-xs font-medium text-foreground/90">
                    {g}
                  </span>
                ))}
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {anime.score ? <Score value={anime.score} /> : null}
              {meta.map((m) => (
                <span key={m}>{m}</span>
              ))}
            </div>
            {synopsis ? <p className="line-clamp-3 text-[0.9375rem] leading-relaxed text-foreground/80">{synopsis}</p> : details.isPending ? (
              <div className="text-[0.9375rem] leading-relaxed">
                <TextLine />
                <TextLine />
                <TextLine bar="w-2/3" />
              </div>
            ) : null}
            <div className="mt-1">
              <Button asChild variant="accent" size="lg">
                <TLink to={animePath(anime.malId, anime.title)}>
                  <RiPlayLargeFill />
                  {t('discover.open')}
                </TLink>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function HeroSkeleton() {
  return (
    <div className="page-frame px-4 pb-8 pt-4 sm:px-6 sm:pt-(--page-top,2rem)">
      <div className="mb-4 flex h-8 items-center gap-1.5">
        {Array.from({ length: 10 }, (_, i) => (
          <Skeleton key={i} className={cn('h-1 rounded-full', i === 0 ? 'w-8' : 'w-4')} />
        ))}
      </div>
      <div className="flex items-end gap-6">
        <Skeleton className="hidden aspect-[2/3] w-44 shrink-0 rounded-xl sm:block" />
        <div className="flex w-full max-w-2xl flex-col gap-3">
          <Skeleton className="h-10 w-3/4" />
          <div className="flex gap-1.5">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
          <Skeleton className="h-4 w-1/3" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <Skeleton className="mt-1 h-11 w-36 rounded-full" />
        </div>
      </div>
    </div>
  )
}

export function DiscoverTop({ items, loading, title, children }: { items: AnimeSummary[]; loading: boolean; title: string; children: ReactNode }) {
  const slides = items.length > 0
  return (
    <div>
      {slides ? <HeroSlides items={items} /> : null}
      {!slides && loading ? <HeroSkeleton /> : null}
      <div className={cn('relative page-frame px-4 sm:px-6', slides || loading ? null : 'pt-4 sm:pt-(--page-top,2rem)')}>
        {slides || loading ? null : <PageHeader title={title} />}
        <div className="mb-10 empty:hidden">
          <RecentSection />
        </div>
        {slides || loading ? <h2 className="mb-4 text-xl font-semibold tracking-tight">{title}</h2> : null}
        {children}
      </div>
    </div>
  )
}

function Trending() {
  const { t } = useTranslation()
  const items = useQuery({ queryKey: ['discover', 'trending', null], queryFn: () => api.trending(null), staleTime: 10 * 60_000 })
  return (
    <Section title={t('discover.trending')}>
      {items.isPending ? (
        <PosterGridSkeleton count={12} />
      ) : (
        <ShortGrid items={items.data ?? []} />
      )}
    </Section>
  )
}

function ShortGrid({ items }: { items: AnimeSummary[] }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <PosterGrid
      rows={expanded ? undefined : 2}
      more={<ShowMoreButton onClick={() => setExpanded(true)} />}
    >
      {items.map((a) => (
        <AnimeCard key={a.malId} anime={a} />
      ))}
    </PosterGrid>
  )
}

function CollectionSection({ name, title }: { name: 'top' | 'anons'; title: string }) {
  const { data, isPending } = useQuery({ queryKey: ['discover', name], queryFn: () => api.discoverCollection(name), staleTime: 10 * 60_000 })
  if (isPending) {
    return (
      <section className="mt-10 first:mt-0">
        <SectionTitleSkeleton />
        <PosterGridSkeleton count={12} />
      </section>
    )
  }
  if (!data?.length) return null
  return (
    <Section title={title}>
      <ShortGrid items={data} />
    </Section>
  )
}

const RECENT_PREVIEW = 12

function RecentSection() {
  const { t } = useTranslation()
  const { data, isPending } = useQuery({ queryKey: ['discover', 'recent'], queryFn: api.discoverRecent, staleTime: 5 * 60_000 })
  const [expanded, setExpanded] = useState(false)
  if (isPending) {
    return (
      <section className="mt-10 first:mt-0">
        <SectionTitleSkeleton />
        <div className="-mx-2 grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 p-2">
              <Skeleton className="aspect-[2/3] w-12 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <TextLine className="text-sm" bar="w-3/4" />
                <TextLine className="text-[0.8125rem]" bar="w-1/3" />
                <TextLine className="text-xs" bar="w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </section>
    )
  }
  if (!data?.length) return null
  const items = expanded ? data : data.slice(0, RECENT_PREVIEW)
  return (
    <Section
      title={t('discover.recent')}
      hint={t('discover.recentHint')}
      media={<Anime365Mark />}
    >
      <div className="-mx-2 grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((r) => (
          <RecentRow key={r.anime.malId} item={r} />
        ))}
      </div>
      {data.length > RECENT_PREVIEW ? (
        <ShowMoreButton expanded={expanded} onClick={() => setExpanded((v) => !v)} />
      ) : null}
    </Section>
  )
}

function RecentRow({ item }: { item: RecentItem }) {
  const { t } = useTranslation()
  const Icon = item.kind === 'voice' || item.kind === 'voiceEn' ? RiMicFill : RiClosedCaptioningFill
  const author = item.author ?? t(`player.${item.kind}`)
  const team = author.replace(/\s*\(.*\)\s*$/, '') || author
  return (
    <TLink
      to={`${animePath(item.anime.malId, item.anime.title)}?episode=${item.episode}&kind=${item.kind}`}
      className="group flex min-w-0 items-center gap-3 rounded-xl p-2 transition-colors hover:bg-muted"
    >
      <div className="aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-lg bg-muted">
        {item.anime.imageUrl ? <Image src={item.anime.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium"><AnimeTitle anime={item.anime} /></div>
        <div className="mt-0.5 flex min-w-0 items-baseline gap-1.5 text-[0.8125rem]">
          <span className="shrink-0 font-medium text-accent">{t('common.episode')} {item.episode}</span>
          <span className="truncate text-xs text-muted-foreground">· {relativeTime(item.at)}</span>
        </div>
        <div className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
          <Icon className="size-3.5 shrink-0" />
          <span className="truncate">{team}</span>
        </div>
      </div>
    </TLink>
  )
}

export function DiscoverSections() {
  const { t } = useTranslation()
  return (
    <>
      <Trending />
      <CollectionSection name="anons" title={t('discover.anons')} />
      <CollectionSection name="top" title={t('discover.top')} />
    </>
  )
}
