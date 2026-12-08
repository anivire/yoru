import { useQuery } from '@tanstack/react-query'
import type { AnimeDetails, ListStatus } from '@yoru/shared'
import { Popover, PopoverContent, PopoverTrigger, Spinner, cn } from '@yoru/ui'
import { RiEdit2Fill } from '@remixicon/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { STATUS_META, TONE_SOLID } from '../lib/list-status'
import { keys } from '../lib/queries'
import { CHOICE_PANEL_CLASS, EDITOR_PANEL_CLASS, ListEditorPanel } from './list-editor'

export function airedLimit(anime: Pick<AnimeDetails, 'status' | 'episodes' | 'latestEpisode'>): number | null {
  if (anime.status === 'finished') return anime.episodes
  if (anime.status === 'upcoming') return 0
  return anime.latestEpisode
}

export function QuickEdit({ malId, status, className }: { malId: number; status?: ListStatus; className?: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const page = useQuery({ queryKey: keys.anime(malId), queryFn: () => api.anime(malId), enabled: open })
  const entry = page.data?.entry ?? null
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t('anime.editEntry')}
          title={t('anime.editEntry')}
          className={cn(
            'grid h-7 cursor-pointer place-items-center rounded-lg transition-[opacity,background-color,filter]',
            status
              ? cn('max-w-[calc(100%-1.25rem)] px-2 text-[0.6875rem] group-hover:w-7 group-hover:px-0 font-semibold shadow-md hover:brightness-110 data-[state=open]:brightness-110', TONE_SOLID[STATUS_META[status].tone])
              : 'w-7 bg-black/45 text-white opacity-0 hover:bg-black/60 focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:bg-white/35 data-[state=open]:opacity-100 [@media(hover:none)]:bg-black/55 [@media(hover:none)]:opacity-100',
            className,
          )}
        >
          {status ? <StatusContent status={status} /> : <RiEdit2Fill className="size-3.5" />}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className={page.data && entry ? EDITOR_PANEL_CLASS : CHOICE_PANEL_CLASS}>
        {page.data ? (
          <ListEditorPanel malId={malId} entry={entry} total={page.data.anime.episodes} aired={airedLimit(page.data.anime)} />
        ) : (
          <div className="grid h-24 place-items-center">
            <Spinner />
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

function StatusContent({ status }: { status: ListStatus }) {
  const { t } = useTranslation()
  const Icon = STATUS_META[status].icon
  return (
    <span className="flex min-w-0 items-center gap-1">
      <Icon className="size-3.5 shrink-0" />
      <span className="truncate group-hover:hidden">{t(`status.${status}`)}</span>
    </span>
  )
}
