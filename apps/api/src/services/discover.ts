import type { AnimeLink, ListStatus, ScheduleItem, Studio, StudioPage } from '@yoru/shared'
import { and, eq, inArray } from 'drizzle-orm'
import { db } from '../db/client'
import { featureEnabled } from '../lib/features'
import { notFound } from '../lib/http'
import { sourceEnabled, sourceUrl } from '../lib/sources'
import { anilist } from './anilist'
import { anime, listEntries } from '../db/schema'
import type { AnimeSummary } from '@yoru/shared'
import { cards } from './cards'
import { currentSeason, shikiSummaries, shikimori } from './shikimori'

const DAY = 86_400_000
const WEEK = 7 * DAY
const WEEKLY_KINDS = new Set(['tv', 'ona', 'tv_special'])
const MAX_RANGE = 70 * DAY

export async function schedule(userId: number, fromIso?: string, toIso?: string): Promise<ScheduleItem[]> {
  const now = Date.now()
  let from = Date.parse(fromIso ?? '') || now - 7 * DAY
  let to = Date.parse(toIso ?? '') || now + 28 * DAY
  if (to < from) [from, to] = [to, from]
  if (to - from > MAX_RANGE) to = from + MAX_RANGE
  const entries = featureEnabled('discover') ? await shikimori.calendar() : []
  const statuses = new Map(
    db
      .select({ malId: listEntries.malId, status: listEntries.status })
      .from(listEntries)
      .where(and(eq(listEntries.userId, userId)))
      .all()
      .map((e) => [e.malId, e.status as ListStatus]),
  )
  const summaries = await cards(shikiSummaries(entries.map((e) => e.anime)))
  const available = new Map(
    entries.length
      ? db
          .select({ malId: anime.malId, latest: anime.latestEpisode })
          .from(anime)
          .where(inArray(anime.malId, entries.map((e) => e.anime.id)))
          .all()
          .map((r) => [r.malId, r.latest ?? 0])
      : [],
  )
  const items: ScheduleItem[] = []
  entries.forEach((e, i) => {
    const summary = summaries[i]!
    const base = Date.parse(e.next_episode_at)
    if (!Number.isFinite(base)) return
    const total = e.anime.episodes || 0
    const weekly = WEEKLY_KINDS.has(e.anime.kind ?? '')
    const push = (episode: number, at: number, estimated: boolean) => {
      if (at < from || at > to || episode < 1) return
      items.push({
        anime: summary,
        episode,
        airingAt: new Date(at).toISOString(),
        listStatus: statuses.get(e.anime.id) ?? null,
        aired: at <= now,
        available: (available.get(e.anime.id) ?? 0) >= episode,
        estimated,
      })
    }
    push(e.next_episode, base, false)
    if (!weekly) return
    for (let k = 1; e.next_episode - k >= 1 && base - k * WEEK >= from; k++) push(e.next_episode - k, base - k * WEEK, true)
    for (let k = 1; (!total || e.next_episode + k <= total) && base + k * WEEK <= to; k++) push(e.next_episode + k, base + k * WEEK, true)
  })
  return items.sort((x, y) => x.airingAt.localeCompare(y.airingAt))
}

const COLLECTIONS = {
  top: { order: 'ranked', limit: 24 },
  anons: { status: 'anons', order: 'popularity', limit: 24 },
} as const

export type Collection = keyof typeof COLLECTIONS

export function isCollection(value: string): value is Collection {
  return value in COLLECTIONS
}

const RESPONSE_TTL = 10 * 60_000
const responses = new Map<string, { at: number; value: Promise<unknown> }>()

export function memoized<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = responses.get(key)
  if (hit && Date.now() - hit.at < RESPONSE_TTL) return hit.value as Promise<T>
  const value = load()
  responses.set(key, { at: Date.now(), value })
  value.catch(() => responses.delete(key))
  return value
}

export function clearDiscoverCache() {
  responses.clear()
}

export function collection(name: Collection): Promise<AnimeSummary[]> {
  if (!featureEnabled('discover')) return Promise.resolve([])
  return memoized(`collection:${name}`, async () => {
    return cards(shikiSummaries(await shikimori.animes(COLLECTIONS[name])))
  })
}

export function trending(genre: number | null): Promise<AnimeSummary[]> {
  if (!featureEnabled('discover')) return Promise.resolve([])
  return memoized(`trending:${genre ?? 'all'}`, async () => {
    const rows = await shikimori.animes({ season: currentSeason(), order: 'popularity', ...(genre ? { genre } : {}) })
    return cards(shikiSummaries(rows))
  })
}

const STUDIO_PAGE = 30
const POPULAR_STUDIOS = 16
const studioKey = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

export async function popularStudios(): Promise<Studio[]> {
  if (!sourceEnabled('shikimori')) return []
  const studios = await shikimori.studios().catch(() => [])
  const byName = new Map(studios.map((s) => [studioKey(s.name), s]))
  const names = sourceEnabled('anilist') ? await anilist.popularStudios().catch(() => []) : []
  const found = names.map((n) => byName.get(studioKey(n))).filter((s) => s !== undefined)
  return (found.length ? found : studios.filter((s) => s.imageUrl)).slice(0, POPULAR_STUDIOS)
}

export async function studioPage(id: number, page: number): Promise<StudioPage> {
  const studio = (await shikimori.studios()).find((s) => s.id === id)
  if (!studio) throw notFound('STUDIO_NOT_FOUND')
  const [rows, ani] = await Promise.all([
    shikimori.animes({ studio: id, order: 'popularity', page, limit: STUDIO_PAGE }),
    page === 1 && sourceEnabled('anilist') ? anilist.studio(studio.name).catch(() => null) : null,
  ])
  const links: AnimeLink[] = [
    { service: 'mal', url: `https://myanimelist.net/anime/producer/${id}` },
    { service: 'shikimori', url: `${sourceUrl('shikimori')}/animes/studio/${id}` },
    ...(ani && studioKey(ani.name) === studioKey(studio.name) ? [{ service: 'anilist' as const, url: ani.siteUrl }] : []),
  ]
  return { studio, links, items: await cards(shikiSummaries(rows)), hasNextPage: rows.length >= STUDIO_PAGE }
}
