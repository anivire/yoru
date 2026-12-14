import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { ImportProgress, ImportSource } from '@yoru/shared'
import { Image, Progress, toast } from '@yoru/ui'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { keys } from '../lib/queries'
import { PROVIDER_NAMES } from './providers'

export const IMPORT_NAMES: Record<ImportSource, string> = { ...PROVIDER_NAMES, seanime: 'Seanime', yoru: 'yoru', animego: 'AnimeGO' }

const TOAST_ID = 'import-progress'

export function useImportStatus() {
  return useQuery({ queryKey: ['import-status'], queryFn: api.importStatus, refetchInterval: (q) => (q.state.data?.running ? 1000 : false), refetchOnWindowFocus: false })
}

function ProgressBody({ progress }: { progress: ImportProgress | null }) {
  const { t } = useTranslation()
  if (!progress || progress.stage === 'loading') {
    return <span>{progress?.total ? t('settings.importProgress.loadingFound', { count: progress.total }) : t('settings.importProgress.loading')}</span>
  }
  return (
    <span className="flex flex-col gap-1.5">
      {progress.title ? <span className="line-clamp-2 text-foreground">{progress.title}</span> : null}
      <Progress value={progress.total ? progress.done / progress.total : 0} className="h-1 bg-field" />
      <span className="flex justify-between gap-2 tabular-nums">
        <span>{t('settings.importProgress.matched', { done: progress.done, total: progress.total })}</span>
        {progress.missed ? <span className="text-warning">{t('settings.importProgress.missed', { count: progress.missed })}</span> : null}
      </span>
    </span>
  )
}

export function ImportProgressToast() {
  const { t } = useTranslation()
  const client = useQueryClient()
  const status = useImportStatus().data
  const running = useRef<ImportSource | null>(null)

  useEffect(() => {
    if (!status) return
    const finished = running.current
    running.current = status.running
    if (status.running) {
      const progress = status.progress
      toast.loading(t('settings.importRunningName', { name: IMPORT_NAMES[status.running] }), {
        id: TOAST_ID,
        duration: Infinity,
        icon: progress?.image ? <Image src={progress.image} alt="" className="h-12 w-[2.125rem] rounded-md object-cover" /> : undefined,
        description: <ProgressBody progress={progress} />,
      })
    } else if (status.failed) toast.error(t('settings.importFailed', { name: IMPORT_NAMES[status.failed] }), { id: TOAST_ID, icon: undefined, description: undefined, duration: undefined })
    else if (finished && status.last) {
      toast.success(t('settings.importDone', { name: IMPORT_NAMES[finished], imported: status.last.imported, updated: status.last.updated, skipped: status.last.skipped }), { id: TOAST_ID, icon: undefined, description: undefined, duration: undefined })
      void client.invalidateQueries({ queryKey: ['list'] })
      void client.invalidateQueries({ queryKey: keys.home })
    }
  }, [status])

  return null
}
