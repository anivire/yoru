import { cachePeek } from '../lib/http'
import { featureEnabled } from '../lib/features'

interface CalendarEntry {
  next_episode: number
  next_episode_at: string
  anime: { id: number; episodes_aired?: number | null }
}

const TTL = 60_000
interface Scheduled {
  aired: number
  nextAt: number
}

let memo: { at: number; map: Map<number, Scheduled> } | null = null

function calendar(): Map<number, Scheduled> {
  if (memo && Date.now() - memo.at < TTL) return memo.map
  const map = new Map<number, Scheduled>()
  if (featureEnabled('discover')) {
    for (const e of cachePeek<CalendarEntry[]>('shiki:calendar') ?? []) {
      const aired = Math.max(e.anime.episodes_aired ?? 0, e.next_episode - 1)
      map.set(e.anime.id, { aired, nextAt: Date.parse(e.next_episode_at) })
    }
  }
  memo = { at: Date.now(), map }
  return map
}

export function airedEpisode(malId: number, available: number | null): number | null {
  const scheduled = calendar().get(malId)?.aired ?? 0
  const value = Math.max(available ?? 0, scheduled)
  return value > 0 ? value : available
}

export function hasNextEpisode(malId: number): boolean {
  const entry = calendar().get(malId)
  return Boolean(entry && entry.aired > 0 && entry.nextAt > Date.now())
}
