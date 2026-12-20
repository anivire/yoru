import type { ImportProgress, ListStatus } from '@yoru/shared'
import { badRequest, upstream, UpstreamError } from '../lib/http'
import { sourceEnabled } from '../lib/sources'
import { searchAnime } from '../providers/search'
import type { ImportItem } from './importers'
import { shikiUrl, shikimori, type ShikiAnime } from './shikimori'

const BASE = 'https://animego.me'
const PAGE_SIZE = 10

const STATUSES: [number, ListStatus][] = [
  [1, 'watching'],
  [2, 'completed'],
  [3, 'paused'],
  [4, 'dropped'],
  [5, 'planning'],
  [6, 'rewatching'],
]

export interface AnimegoEntry {
  title: string
  romaji: string | null
  image: string | null
  status: ListStatus
  progress: number
  episodes: number | null
  score: number | null
}

export function animegoProfile(input: string): string {
  const value = input.trim()
  const match = value.match(/^(?:https?:\/\/)?(?:www\.)?animego\.[a-z]+\/user\/([\w.-]+)/i) ?? value.match(/^([\w.-]+)$/)
  if (!match) badRequest('ANIMEGO_PROFILE_INVALID')
  return match[1]!
}

async function page(path: string): Promise<string> {
  const res = await upstream('animego', 'AnimeGO', `${BASE}${path}`, { headers: { Accept: 'text/html' }, timeoutMs: 20_000 })
  if (res.status === 404) badRequest('ANIMEGO_NOT_FOUND')
  if (!res.ok) throw new UpstreamError('animego', res.status, `AnimeGO HTTP ${res.status}`)
  return res.text()
}

export async function checkAnimegoProfile(user: string) {
  const html = await page(`/user/${encodeURIComponent(user)}`)
  if (!html.includes('profile-my-list-count-all')) badRequest('ANIMEGO_NOT_FOUND')
}

function decode(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .trim()
}

export function parseAnimegoPage(html: string, status: ListStatus): AnimegoEntry[] {
  return html
    .split('class="user-mylist__item ')
    .slice(1)
    .flatMap((chunk) => {
      const title = chunk.match(/<a class="text-line-clamp"[^>]*>([^<]+)<\/a>/)?.[1]
      if (!title) return []
      const image = chunk.match(/<img[^>]+src="(https:\/\/[^"]+)"/)?.[1] ?? null
      const romaji = chunk.match(/<div class="fw-lighter small[^"]*"[^>]*>([^<]+)<\/div>/)?.[1]
      const score = Number(chunk.match(/data-rating-value>(\d+)</)?.[1]) || null
      const counter = chunk.match(/#player"[^>]*>[^<\d]*(\d+)\s*\/\s*(\d+)?/)
      const episodes = Number(counter?.[2]) || null
      const watched = Number(counter?.[1]) || 0
      return [{
        title: decode(title),
        romaji: romaji ? decode(romaji) || null : null,
        image,
        status,
        progress: status === 'completed' && episodes ? Math.max(watched, episodes) : watched,
        episodes,
        score,
      }]
    })
}

async function fetchEntries(user: string, onPage: (found: number) => void): Promise<AnimegoEntry[]> {
  const entries: AnimegoEntry[] = []
  for (const [type, status] of STATUSES) {
    for (let n = 1; n <= 500; n++) {
      const found = parseAnimegoPage(await page(`/user/${encodeURIComponent(user)}?type=${type}&page=${n}`), status)
      entries.push(...found)
      onPage(entries.length)
      if (found.length < PAGE_SIZE) break
    }
  }
  return entries
}

const normalize = (s: string | null | undefined) => (s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, '')

async function fromShikimori(entry: AnimegoEntry): Promise<ShikiAnime | null> {
  const queries = [...new Set([entry.romaji, entry.title].filter((q): q is string => Boolean(q)))]
  let first: ShikiAnime | null = null
  for (const search of queries) {
    const found = await shikimori.animes({ search, limit: 10 })
    first ??= found[0] ?? null
    const exact = found.find((a) => normalize(a.russian) === normalize(entry.title) || (entry.romaji && normalize(a.name) === normalize(entry.romaji)))
    if (exact) return exact
  }
  return first
}

async function toItem(entry: AnimegoEntry): Promise<ImportItem> {
  const base = { status: entry.status, progress: entry.progress, score: entry.score, rewatches: 0, notes: null, startedAt: null, completedAt: null }
  if (sourceEnabled('shikimori')) {
    const found = await fromShikimori(entry).catch(() => null)
    if (found) {
      return { ...base, malId: found.id, title: found.name, imageUrl: shikiUrl(found.image?.original), type: found.kind ?? null, episodes: found.episodes || entry.episodes }
    }
  }
  const result = await searchAnime({ q: entry.romaji ?? entry.title, page: 1, genres: [], params: {} }).catch(() => null)
  const hit = result?.items.find((a) => normalize(a.title) === normalize(entry.romaji)) ?? result?.items[0]
  return { ...base, malId: hit?.malId ?? null, title: hit?.title ?? entry.romaji ?? entry.title, imageUrl: hit?.imageUrl ?? null, type: hit?.type ?? null, episodes: hit?.episodes ?? entry.episodes }
}

export async function fetchAnimegoList(user: string, onProgress: (progress: ImportProgress) => void): Promise<ImportItem[]> {
  const items: ImportItem[] = []
  const seen = new Set<number>()
  let missed = 0
  const entries = await fetchEntries(user, (found) => onProgress({ stage: 'loading', done: 0, total: found, title: null, image: null, missed: 0 }))
  for (const [i, entry] of entries.entries()) {
    onProgress({ stage: 'matching', done: i, total: entries.length, title: entry.title, image: entry.image, missed })
    const item = await toItem(entry)
    if (!item.malId) missed++
    if (item.malId && seen.has(item.malId)) continue
    if (item.malId) seen.add(item.malId)
    items.push(item)
  }
  return items
}
