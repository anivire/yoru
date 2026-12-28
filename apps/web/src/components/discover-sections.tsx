import { useQuery } from '@tanstack/react-query'
import type { AnimeSummary } from '@yoru/shared'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimeCard, PosterGrid } from './anime-cards'
import { Section, ShowMoreButton } from './app-shell'
import { PosterGridSkeleton, SectionTitleSkeleton } from './skeletons'
import { api } from '../lib/api'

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
