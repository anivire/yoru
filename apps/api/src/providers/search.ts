import type { Genre, SearchFeature, SearchResult } from '@yoru/shared'
import { cards } from '../services/cards'
import { activeProviders } from './chain'
import type { SearchProvider, SearchQuery } from './types'

let genresFrom: string | null = null

export async function searchGenres(): Promise<Genre[]> {
  for (const provider of activeProviders('search')) {
    if (!provider.genres || !provider.features.includes('genres')) continue
    try {
      const genres = await provider.genres()
      genresFrom = provider.id
      return genres
    } catch {
      continue
    }
  }
  return []
}

function usable(provider: SearchProvider, query: SearchQuery): boolean {
  if (query.status === 'upcoming' && !provider.features.includes('upcoming')) return false
  return provider.accepts(query) && (!query.genres.length || provider.id === genresFrom)
}

export async function searchAnime(query: SearchQuery): Promise<SearchResult> {
  if (query.genres.length && !genresFrom) await searchGenres()
  const providers = activeProviders('search')
  const upcoming = providers.some((p) => usable(p, { ...query, status: 'upcoming' }))
  const withUpcoming = (features: SearchFeature[]): SearchFeature[] => (upcoming && !features.includes('upcoming') ? [...features, 'upcoming'] : features)
  let lastError: unknown = null
  let empty: SearchResult | null = null
  for (const provider of providers) {
    if (!usable(provider, query)) continue
    try {
      const page = await provider.search(query)
      const result = { items: await cards(page.items), pagination: { page: query.page, hasNextPage: page.hasNextPage, total: page.total }, provider: provider.id, features: withUpcoming(provider.features) }
      if (result.items.length) return result
      empty ??= result
    } catch (error) {
      lastError = error
    }
  }
  if (empty) return empty
  if (lastError) throw lastError
  return { items: [], pagination: { page: query.page, hasNextPage: false, total: 0 }, provider: '', features: withUpcoming([]) }
}
