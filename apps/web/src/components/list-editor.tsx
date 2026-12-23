import { LIST_STATUSES, type ListEntry, type ListStatus } from '@yoru/shared'
import { Button, Popover, PopoverClose, PopoverContent, PopoverTrigger, Segmented, Select, StarIcon, Tooltip, cn } from '@yoru/ui'
import { QuickNotes, useNoteCount } from './notes'
import { RiAddFill, RiArrowDownSFill, RiBookmark3Fill, RiDeleteBin6Fill, RiEdit2Fill, RiHeart3Fill, RiHeart3Line, RiRepeatFill, RiStickyNoteFill, RiSubtractFill } from '@remixicon/react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDeleteEntry, useSaveEntry } from '../lib/queries'
import { STATUS_META, StatusIcon, StatusLabel, TONE_SOLID } from '../lib/list-status'

function DateField({ label, value, onChange }: { label: string; value: string | null; onChange: (value: string | null) => void }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <input
        type="date"
        value={value?.slice(0, 10) ?? ''}
        max="9999-12-31"
        onChange={(e) => onChange(e.target.value || null)}
        className="h-9 w-full min-w-0 rounded-lg bg-field px-2.5 text-[0.8125rem] text-foreground transition-colors [color-scheme:inherit] hover:bg-field-hover focus-visible:bg-field-hover focus-visible:outline-none"
      />
    </label>
  )
}

function EntryControls({ malId, entry, total, aired }: { malId: number; entry: ListEntry; total: number | null; aired: number | null }) {
  const { t } = useTranslation()
  const save = useSaveEntry(malId)
  const remove = useDeleteEntry(malId)
  const limit = aired ?? total
  const setProgress = (value: number) => {
    const progress = Math.max(0, limit !== null ? Math.min(limit, value) : value)
    if (progress === entry.progress) return
    save.mutate({ status: entry.status === 'planning' && progress > 0 ? 'watching' : entry.status, progress })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Select
          className="min-w-0 flex-1"
          value={entry.status}
          onValueChange={(v) => save.mutate({ status: v as ListStatus })}
          options={LIST_STATUSES.map((s) => ({ value: s, label: <StatusLabel status={s} /> }))}
        />
        <Tooltip content={entry.favorite ? t('anime.unmarkFavorite') : t('anime.markFavorite')}>
          <button
            type="button"
            aria-pressed={entry.favorite}
            aria-label={entry.favorite ? t('anime.unmarkFavorite') : t('anime.markFavorite')}
            onClick={() => save.mutate({ status: entry.status, favorite: !entry.favorite })}
            className={cn(
              'grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg bg-field transition-colors hover:bg-field-hover [&_svg]:size-4',
              entry.favorite ? 'text-danger' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {entry.favorite ? <RiHeart3Fill /> : <RiHeart3Line />}
          </button>
        </Tooltip>
      </div>
      <div className="grid grid-cols-1 gap-2 min-[22rem]:grid-cols-3">
      <div className="flex h-9 items-center justify-between rounded-lg bg-field">
        <button type="button" aria-label="-1" onClick={() => setProgress(entry.progress - 1)} className="grid h-full w-8 cursor-pointer place-items-center rounded-l-lg text-muted-foreground hover:bg-field-hover hover:text-foreground">
          <RiSubtractFill className="size-3.5" />
        </button>
        <EpisodeInput value={entry.progress} total={total} onCommit={setProgress} />
        <button
          type="button"
          aria-label="+1"
          disabled={limit !== null && entry.progress >= limit}
          onClick={() => setProgress(entry.progress + 1)}
          className="grid h-full w-8 cursor-pointer place-items-center rounded-r-lg text-muted-foreground hover:bg-field-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <RiAddFill className="size-3.5" />
        </button>
      </div>
      <Select
        className="w-full"
        value={entry.score ? String(Math.round(entry.score)) : '0'}
        onValueChange={(v) => save.mutate({ status: entry.status, score: Number(v) || null })}
        icon={<StarIcon className={entry.score ? 'text-amber-500' : undefined} />}
        options={[{ value: '0', label: t('anime.noScore') }, ...Array.from({ length: 10 }, (_, i) => ({ value: String(10 - i), label: String(10 - i) }))]}
      />
      <Tooltip content={t('anime.rewatches')}>
        <div className="flex h-9 items-center justify-between rounded-lg bg-field">
          <button
            type="button"
            aria-label="-1"
            disabled={entry.rewatches <= 0}
            onClick={() => save.mutate({ status: entry.status, rewatches: entry.rewatches - 1 })}
            className="grid h-full w-8 cursor-pointer place-items-center rounded-l-lg text-muted-foreground hover:bg-field-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
          >
            <RiSubtractFill className="size-3.5" />
          </button>
          <span className="inline-flex min-w-12 items-center justify-center gap-1.5 px-1 text-[0.8125rem]">
            <RiRepeatFill className="size-3.5 text-muted-foreground" />
            <span className="font-mono">{entry.rewatches}</span>
          </span>
          <button
            type="button"
            aria-label="+1"
            onClick={() => save.mutate({ status: entry.status, rewatches: entry.rewatches + 1 })}
            className="grid h-full w-8 cursor-pointer place-items-center rounded-r-lg text-muted-foreground hover:bg-field-hover hover:text-foreground"
          >
            <RiAddFill className="size-3.5" />
          </button>
        </div>
      </Tooltip>
      </div>
      <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
        <DateField label={t('anime.startedAt')} value={entry.startedAt} onChange={(v) => save.mutate({ status: entry.status, startedAt: v })} />
        <DateField label={t('anime.completedAt')} value={entry.completedAt} onChange={(v) => save.mutate({ status: entry.status, completedAt: v })} />
      <Popover>
        <Tooltip content={t('common.remove')}>
          <PopoverTrigger asChild>
            <Button variant="danger" size="icon" aria-label={t('common.remove')}>
              <RiDeleteBin6Fill />
            </Button>
          </PopoverTrigger>
        </Tooltip>
        <PopoverContent className="w-64 p-3" align="end">
          <p className="text-sm">{t('anime.removeConfirm')}</p>
          <div className="mt-3 flex justify-end gap-2">
            <PopoverClose asChild>
              <Button size="sm" variant="ghost">
                {t('common.cancel')}
              </Button>
            </PopoverClose>
            <Button size="sm" variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
              {t('common.remove')}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      </div>
    </div>
  )
}

function StatusChoice({ malId }: { malId: number }) {
  const { t } = useTranslation()
  const save = useSaveEntry(malId)
  return (
    <>
      <div className="px-3 pb-1 pt-2 text-xs font-medium text-subtle-foreground">{t('anime.chooseStatus')}</div>
      {LIST_STATUSES.map((status) => (
        <button
          key={status}
          type="button"
          onClick={() => save.mutate({ status })}
          className="flex w-full cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-muted"
        >
          <StatusIcon status={status} />
          {t(`status.${status}`)}
        </button>
      ))}
    </>
  )
}

function EntryTabs({ malId, entry, total, aired }: { malId: number; entry: ListEntry; total: number | null; aired: number | null }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'list' | 'notes'>('list')
  const count = useNoteCount(malId)
  return (
    <div className="flex min-h-0 flex-col gap-3">
      <Segmented
        size="sm"
        className="w-full shrink-0 [&>button]:flex-1"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'list', label: t('anime.inList'), icon: <RiBookmark3Fill /> },
          { value: 'notes', label: t('notes.title'), icon: <RiStickyNoteFill />, count: count || undefined },
        ]}
      />
      {tab === 'list' ? <EntryControls malId={malId} entry={entry} total={total} aired={aired} /> : <QuickNotes malId={malId} />}
    </div>
  )
}

function EpisodeInput({ value, total, onCommit }: { value: number; total: number | null | undefined; onCommit: (value: number) => void }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<string | null>(null)
  const cancelled = useRef(false)
  const commit = () => {
    if (!cancelled.current && draft !== null && draft !== '') onCommit(Number(draft))
    cancelled.current = false
    setDraft(null)
  }
  return (
    <label className="flex min-w-16 cursor-text items-center justify-center px-1 font-mono text-[0.8125rem] tabular-nums">
      <input
        value={draft ?? String(value)}
        inputMode="numeric"
        aria-label={t('anime.progress')}
        onFocus={(e) => {
          setDraft(String(value))
          e.currentTarget.select()
        }}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            e.stopPropagation()
            cancelled.current = true
            e.currentTarget.blur()
          }
        }}
        style={{ width: `${Math.max(1, (draft ?? String(value)).length)}ch` }}
        className="bg-transparent text-right outline-none"
      />
      <span className="opacity-55">/{total ?? '?'}</span>
    </label>
  )
}

export function ListEditorPanel({ malId, entry, total, aired, notes }: { malId: number; entry: ListEntry | null; total: number | null; aired: number | null; notes?: boolean }) {
  if (!entry) return <StatusChoice malId={malId} />
  return notes ? <EntryTabs malId={malId} entry={entry} total={total} aired={aired} /> : <EntryControls malId={malId} entry={entry} total={total} aired={aired} />
}

export const EDITOR_PANEL_CLASS = 'flex max-h-[calc(100dvh-1.5rem)] w-[min(28rem,calc(100vw-2rem))] flex-col overflow-y-auto p-3'
export const CHOICE_PANEL_CLASS = 'max-h-[calc(100dvh-1.5rem)] w-56 overflow-y-auto p-1.5'

export function panelOffset(trigger: DOMRect | null, rem: number, align: 'start' | 'center' | 'end') {
  if (!trigger) return 0
  const gap = 12
  const viewport = document.documentElement.clientWidth
  const width = Math.min(rem * parseFloat(getComputedStyle(document.documentElement).fontSize), viewport - 32)
  const wanted = align === 'start' ? trigger.left : align === 'end' ? trigger.right - width : trigger.left + (trigger.width - width) / 2
  return Math.min(Math.max(wanted, gap), viewport - width - gap) - trigger.left
}

export function ListEditor({
  malId,
  entry,
  total,
  aired,
  compact,
}: {
  malId: number
  entry: ListEntry | null
  total: number | null
  aired: number | null
  compact?: boolean
}) {
  const { t } = useTranslation()
  const button = useRef<HTMLButtonElement>(null)
  const [trigger, setTrigger] = useState<DOMRect | null>(null)

  return (
    <Popover onOpenChange={(open) => open && setTrigger(button.current?.getBoundingClientRect() ?? null)}>
      <PopoverTrigger asChild ref={button}>
        {compact ? (
          <Button variant="secondary" size="icon-sm" className="rounded-full" aria-label={t('anime.editEntry')}>
            <RiEdit2Fill />
          </Button>
        ) : (
        <Button variant="accent" size="sm" className={cn('w-full gap-1.5', entry && TONE_SOLID[STATUS_META[entry.status].tone])}>
          {entry ? <StatusIcon status={entry.status} className="text-current" /> : <RiAddFill />}
          <span className="flex-1 truncate text-left">{entry ? t(`status.${entry.status}`) : t('anime.add')}</span>
          <RiArrowDownSFill className="-mr-1 size-5! opacity-70" />
        </Button>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" alignOffset={entry ? panelOffset(trigger, 28, compact ? 'center' : 'start') : 0} avoidCollisions={false} className={entry ? EDITOR_PANEL_CLASS : 'w-[var(--radix-popover-trigger-width)] min-w-56 p-1.5'}>
        <ListEditorPanel malId={malId} entry={entry} total={total} aired={aired} />
      </PopoverContent>
    </Popover>
  )
}
