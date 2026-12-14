import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { ImportSource } from '@yoru/shared'
import { Image, Progress, Spinner, cn, toast } from '@yoru/ui'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { keys } from '../lib/queries'
import { PROVIDER_NAMES } from './providers'

export const IMPORT_NAMES: Record<ImportSource, string> = { ...PROVIDER_NAMES, seanime: 'Seanime', yoru: 'yoru', animego: 'AnimeGO' }

export function useImportStatus() {
  return useQuery({ queryKey: ['import-status'], queryFn: api.importStatus, refetchInterval: (q) => (q.state.data?.running ? 1000 : false), refetchOnWindowFocus: false })
}

export function ImportProgressWidget({ className }: { className?: string }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const status = useImportStatus().data
  const running = useRef<ImportSource | null>(null)

  useEffect(() => {
    if (!status) return
    const finished = running.current
    running.current = status.running
    if (status.failed) toast.error(t('settings.importFailed', { name: IMPORT_NAMES[status.failed] }))
    else if (finished && !status.running && status.last) {
      toast.success(t('settings.importDone', { name: IMPORT_NAMES[finished], imported: status.last.imported, updated: status.last.updated, skipped: status.last.skipped }))
      void client.invalidateQueries({ queryKey: ['list'] })
      void client.invalidateQueries({ queryKey: keys.home })
    }
  }, [status])

  const source = status?.running
  const progress = status?.progress
  const matching = progress?.stage === 'matching'
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'pointer-events-none fixed right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] gap-3 rounded-xl bg-popover p-2.5 pr-4 shadow-[0_2px_6px_-2px_rgb(0_0_0/0.12),0_18px_48px_-12px_rgb(0_0_0/0.3)] ring-1 ring-foreground/[0.06] transition-[opacity,scale] duration-200 [--field:var(--raised-field)]',
        className,
        source ? 'scale-100 opacity-100' : 'scale-95 opacity-0',
      )}
    >
      {matching && progress.image ? (
        <Image src={progress.image} alt="" className="h-14 w-10 shrink-0 rounded-md object-cover" />
      ) : (
        <span className="grid h-14 w-10 shrink-0 place-items-center rounded-md bg-field text-muted-foreground">
          <Spinner className="size-4" />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-medium">{source ? t('settings.importRunningName', { name: IMPORT_NAMES[source] }) : null}</span>
          {matching && progress.total ? <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{Math.round((progress.done / progress.total) * 100)}%</span> : null}
        </div>
        {matching ? (
          <>
            {progress.title ? <span className="truncate text-[0.8125rem] text-muted-foreground">{progress.title}</span> : null}
            <Progress value={progress.total ? progress.done / progress.total : 0} className="h-1 bg-field" />
            <span className="flex justify-between gap-2 text-xs text-muted-foreground tabular-nums">
              <span>{t('settings.importProgress.matched', { done: progress.done, total: progress.total })}</span>
              {progress.missed ? <span className="text-warning">{t('settings.importProgress.missed', { count: progress.missed })}</span> : null}
            </span>
          </>
        ) : (
          <span className="text-[0.8125rem] text-muted-foreground">{progress?.total ? t('settings.importProgress.loadingFound', { count: progress.total }) : t('settings.importProgress.loading')}</span>
        )}
      </div>
    </div>
  )
}
