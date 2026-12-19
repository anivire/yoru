import type { AnimeSummary, ListMark } from '@yoru/shared'
import { api } from './api'

const MAX_PAGES = 20

export type SearchParams = Record<string, string | number | undefined>

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const item = copy[i]!
    copy[i] = copy[j]!
    copy[j] = item
  }
  return copy
}

export async function randomAnime(params: SearchParams, marks: Record<number, ListMark> | undefined): Promise<AnimeSummary[]> {
  const first = await api.search({ ...params, page: 1 })
  const perPage = first.items.length
  const known = first.pagination.total && perPage ? Math.ceil(first.pagination.total / perPage) : first.pagination.hasNextPage ? MAX_PAGES : 1
  const page = 1 + Math.floor(Math.random() * Math.min(MAX_PAGES, known))
  const items = page === 1 ? first.items : await api.search({ ...params, page }).then((r) => (r.items.length ? r.items : first.items), () => first.items)
  const fresh = items.filter((a) => !marks?.[a.malId] || marks[a.malId]!.status === 'planning')
  return shuffle(fresh.length ? fresh : items)
}
