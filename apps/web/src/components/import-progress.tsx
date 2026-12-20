import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ImportSource } from '@yoru/shared'
import { RiCollapseDiagonalFill } from '@remixicon/react'
import { Button, Image, Progress, Spinner, cn, toast } from '@yoru/ui'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { errorMessage, keys } from '../lib/queries'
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
  const [collapsed, setCollapsed] = useState(false)
  const cancel = useMutation({
    mutationFn: api.cancelImport,
    onSuccess: () => {
      running.current = null
      toast(t('settings.importProgress.cancelled'))
      void client.invalidateQueries({ queryKey: ['import-status'] })
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  })

  useEffect(() => {
    if (!status) return
    const finished = running.current
    running.current = status.running
    if (!status.running) setCollapsed(false)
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
  const percent = matching && progress.total ? Math.round((progress.done / progress.total) * 100) : null
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'fixed right-4 z-50 rounded-xl bg-popover shadow-[0_2px_6px_-2px_rgb(0_0_0/0.12),0_18px_48px_-12px_rgb(0_0_0/0.3)] ring-1 ring-foreground/[0.06] transition-[opacity,scale] duration-200 [--field:var(--raised-field)]',
        collapsed ? 'size-11' : 'flex w-[356px] max-w-[calc(100vw-2rem)] flex-col gap-3 p-3 pr-4',
        className,
        source ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0',
      )}
    >
      {collapsed ? (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label={source ? t('settings.importRunningName', { name: IMPORT_NAMES[source] }) : undefined}
          className="grid size-full cursor-pointer place-items-center rounded-xl text-muted-foreground hover:text-foreground"
        >
          <Spinner className="size-4" />
        </button>
      ) : (
        <>
          <div className="flex gap-3">
            {matching && progress.image ? (
              <Image src={progress.image} alt="" className="aspect-[5/7] w-14 shrink-0 rounded-md object-cover" />
            ) : (
              <span className="grid aspect-[5/7] w-14 shrink-0 place-items-center rounded-md bg-field text-muted-foreground">
                <Spinner className="size-4" />
              </span>
            )}
            <div className="flex min-w-0 flex-1 flex-col justify-center">
              <div className="flex items-center justify-between gap-2">
                <div className="truncate text-sm font-semibold">{source ? t('settings.importRunningName', { name: IMPORT_NAMES[source] }) : null}</div>
                {percent !== null ? <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{percent}%</span> : null}
              </div>
              <p className="mt-0.5 truncate text-[0.8125rem] text-muted-foreground">
                {matching ? progress.title : progress?.total ? t('settings.importProgress.loadingFound', { count: progress.total }) : t('settings.importProgress.loading')}
              </p>
              <div className="mt-3 flex flex-col gap-1.5">
                <Progress value={percent === null ? 0 : percent / 100} className="h-1 bg-field" />
                <span className="flex justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                  <span>{matching ? t('settings.importProgress.matched', { done: progress.done, total: progress.total }) : null}</span>
                  {matching && progress.missed ? <span className="text-warning">{t('settings.importProgress.missed', { count: progress.missed })}</span> : null}
                </span>
              </div>
            </div>
          </div>
          <div className="ml-[4.25rem] grid grid-cols-2 gap-2">
            <Button size="sm" variant="secondary" onClick={() => setCollapsed(true)}>
              <RiCollapseDiagonalFill />
              {t('settings.importProgress.hide')}
            </Button>
            <Button size="sm" variant="ghost" loading={cancel.isPending} onClick={() => cancel.mutate()}>
              {t('settings.importProgress.cancel')}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
