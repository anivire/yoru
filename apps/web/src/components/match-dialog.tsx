import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ProviderMatch } from '@yoru/shared'
import { Badge, Button, Dialog, DialogContent, DialogTrigger, Image, Input, Spinner, Tooltip, cn } from '@yoru/ui'
import { RiLinksFill, RiSearchFill } from '@remixicon/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { keys } from '../lib/queries'
import { useDebounced } from '../lib/use-debounced'

export function MatchDialog({ malId, match, defaultQuery }: { malId: number; match: ProviderMatch | undefined; defaultQuery: string }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState(defaultQuery)
  const debounced = useDebounced(query.trim())
  const results = useQuery({ queryKey: ['match-search', debounced], queryFn: () => api.matchSearch(debounced), enabled: open && debounced.length >= 2 })
  const set = useMutation({
    mutationFn: (providerId: number | null) => api.setMatch(malId, providerId),
    onSuccess: (data) => {
      client.setQueryData(keys.match(malId), data)
      void client.invalidateQueries({ queryKey: keys.episodes(malId) })
      void client.invalidateQueries({ queryKey: ['translations', malId] })
      setOpen(false)
    },
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Tooltip content={t('player.manualMatch')}>
        <DialogTrigger asChild>
          <Button variant="ghost" aria-label={t('player.manualMatch')} className="h-10 w-10 rounded-xl bg-foreground/[0.05] px-0 @min-[60rem]:w-auto @min-[60rem]:bg-transparent @min-[60rem]:px-3.5">
            <RiLinksFill />
            <span className="hidden @min-[60rem]:inline">{t('player.manualMatch')}</span>
          </Button>
        </DialogTrigger>
      </Tooltip>
      <DialogContent title={t('player.matchTitle')} description={t('player.matchHint')} className="w-[min(92vw,36rem)]">
        <div className="flex flex-col gap-3 p-4">
          {match?.providerId ? <div className="text-[0.8125rem] text-muted-foreground">{t('player.matched', { title: match.title })}</div> : null}
          <div className="relative">
            <RiSearchFill className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('player.matchSearch')} className="pl-9" autoFocus />
          </div>
          <div className="flex min-h-40 flex-col gap-1">
            {results.isFetching ? (
              <div className="grid h-40 place-items-center">
                <Spinner />
              </div>
            ) : (
              results.data?.map((c) => (
                <button
                  key={c.providerId}
                  type="button"
                  onClick={() => set.mutate(c.providerId)}
                  className={cn('flex cursor-pointer items-center gap-3 rounded-lg p-2 text-left hover:bg-muted', match?.providerId === c.providerId && 'bg-accent-soft')}
                >
                  {c.posterUrl ? <Image src={c.posterUrl} alt="" className="h-14 w-10 shrink-0 rounded object-cover" loading="lazy" /> : null}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{c.title}</div>
                    <div className="text-xs text-muted-foreground">{[c.type, c.year, c.episodes ? `${c.episodes} ${t('common.episodes')}` : null].filter(Boolean).join(' · ')}</div>
                  </div>
                  {c.malId === malId ? (
                    <Badge size="sm" variant="success">
                      MAL
                    </Badge>
                  ) : null}
                </button>
              ))
            )}
          </div>
          {match?.manual ? (
            <Button variant="secondary" onClick={() => set.mutate(null)} loading={set.isPending} className="self-start">
              {t('player.matchAuto')}
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
