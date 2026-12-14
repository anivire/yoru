import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { ImportSource } from '@yoru/shared'
import { Spinner, cn, toast } from '@yoru/ui'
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
  const percent = progress?.total ? Math.round((progress.done / progress.total) * 100) : null
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'pointer-events-none fixed right-4 z-50 flex w-64 flex-col gap-2 rounded-xl bg-raised p-3 shadow-lg transition-[opacity,scale] duration-200',
        className,
        source ? 'scale-100 opacity-100' : 'scale-95 opacity-0',
      )}
    >
      <div className="flex items-center gap-2 text-sm font-medium">
        <Spinner />
        <span className="truncate">{source ? t('settings.importRunningName', { name: IMPORT_NAMES[source] }) : null}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-field">
        <div className={cn('h-full rounded-full bg-accent transition-[width] duration-500', percent === null && 'w-1/3 animate-pulse')} style={percent === null ? undefined : { width: `${percent}%` }} />
      </div>
      <div className="text-xs text-muted-foreground tabular-nums">
        {progress?.total ? t('settings.importProgress', { done: progress.done, total: progress.total }) : t('settings.importLoading')}
      </div>
    </div>
  )
}
