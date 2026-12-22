import type { ExportFormat } from '@yoru/shared'
import { toast } from '@yoru/ui'
import { useTranslation } from 'react-i18next'
import { api } from './api'
import { errorMessage, useUser } from './queries'

const SUFFIX: Record<ExportFormat, string> = { yoru: '.yoru.json', json: '.json', csv: '.csv', 'mal-xml': '-mal.xml' }

interface SaveHandle {
  createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }>
}

type SavePicker = (options: { suggestedName: string }) => Promise<SaveHandle>

async function saveExport(format: ExportFormat, username: string): Promise<boolean> {
  const picker = (window as Window & { showSaveFilePicker?: SavePicker }).showSaveFilePicker
  if (!picker) {
    window.location.assign(api.exportUrl(format))
    return false
  }
  let handle: SaveHandle
  try {
    handle = await picker({ suggestedName: `yoru-${username}-${new Date().toISOString().slice(0, 10)}${SUFFIX[format]}` })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return false
    window.location.assign(api.exportUrl(format))
    return false
  }
  const file = await api.exportFile(format)
  const writable = await handle.createWritable()
  await writable.write(file)
  await writable.close()
  return true
}

export function useSaveExport() {
  const { t } = useTranslation()
  const user = useUser()
  return (format: ExportFormat) =>
    void saveExport(format, user.username).then(
      (saved) => saved && toast.success(t('common.saved')),
      (error: Error) => toast.error(errorMessage(error, t)),
    )
}
