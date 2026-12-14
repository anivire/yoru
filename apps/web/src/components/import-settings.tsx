import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { EXPORT_FORMATS, type ExportFormat, IMPORT_PROVIDERS, type ImportSource } from '@yoru/shared'
import { Badge, Button, Card, Code, Input, LogoMark, Spinner, toast } from '@yoru/ui'
import { RiAlertFill, RiBracesFill, RiCheckboxCircleFill, RiDownload2Fill, RiFileCodeFill, RiFileExcel2Fill, RiFileUploadFill, RiLinkM, RiShieldFill } from '@remixicon/react'
import { useEffect, useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { api } from '../lib/api'
import { exportFormatName, formatDate } from '../lib/format'
import { errorMessage, keys, useUser } from '../lib/queries'
import { SEANIME_LOGO } from '../lib/logos'
import { PROVIDER_NAMES, ProviderIcon } from './providers'
import { Block } from './settings-block'
import { TLink } from './transition-link'

const IMPORT_NAMES: Record<ImportSource, string> = { ...PROVIDER_NAMES, seanime: 'Seanime', yoru: 'yoru', animego: 'AnimeGO' }

const EXPORT_ICONS = { yoru: RiBracesFill, json: RiBracesFill, csv: RiFileExcel2Fill, 'mal-xml': RiFileCodeFill } satisfies Record<ExportFormat, unknown>

function YoruImport() {
  const { t } = useTranslation()
  const client = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const upload = useMutation({
    mutationFn: api.importYoru,
    onSuccess: (r) => {
      toast.success(t('settings.importDone', { name: 'yoru', imported: r.imported, updated: r.updated, skipped: r.skipped }))
      void client.invalidateQueries({ queryKey: ['list'] })
      void client.invalidateQueries({ queryKey: keys.home })
      void client.invalidateQueries({ queryKey: ['import-status'] })
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  })
  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-field">
            <LogoMark size={26} />
          </span>
          <div className="min-w-0">
            <div className="font-medium">yoru</div>
            <p className="text-xs text-muted-foreground">{t('settings.yoruFile.hint')}</p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{t('settings.yoruFile.note')}</p>
      </div>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) upload.mutate(file)
          e.target.value = ''
        }}
      />
      <Button variant="secondary" size="sm" loading={upload.isPending} onClick={() => input.current?.click()} className="mt-auto self-start">
        <RiFileUploadFill />
        {t('settings.seanime.choose')}
      </Button>
    </Card>
  )
}

function SeanimeImport() {
  const { t } = useTranslation()
  const client = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const upload = useMutation({
    mutationFn: api.importSeanime,
    onSuccess: (r) => {
      toast.success(t('settings.importDone', { name: 'Seanime', imported: r.imported, updated: r.updated, skipped: r.skipped }))
      void client.invalidateQueries({ queryKey: ['list'] })
      void client.invalidateQueries({ queryKey: keys.home })
      void client.invalidateQueries({ queryKey: ['import-status'] })
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  })
  const paths = [
    ['Windows', String.raw`%APPDATA%\Seanime\offline\local.db`],
    ['macOS', '~/Library/Application Support/Seanime/offline/local.db'],
    ['Linux', '~/.config/Seanime/offline/local.db'],
  ]
  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-black">
            <img src={SEANIME_LOGO} alt="" className="size-7 object-contain" />
          </span>
          <div className="min-w-0">
            <div className="font-medium">Seanime</div>
            <p className="text-xs text-muted-foreground">{t('settings.seanime.hint')}</p>
          </div>
        </div>
        <div className="flex flex-col gap-1 text-[0.8125rem] text-muted-foreground">
          {paths.map(([os, path]) => (
            <div key={os} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
              <span className="shrink-0 text-subtle-foreground sm:w-16">{os}</span>
              <Code>{path}</Code>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{t('settings.seanime.note')}</p>
      </div>
      <input
        ref={input}
        type="file"
        accept=".db,.json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) upload.mutate(file)
          e.target.value = ''
        }}
      />
      <Button variant="secondary" size="sm" loading={upload.isPending} onClick={() => input.current?.click()} className="self-start">
        <RiFileUploadFill />
        {t('settings.seanime.choose')}
      </Button>
    </Card>
  )
}

function AnimegoImport({ running }: { running: boolean }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [profile, setProfile] = useState('')
  const start = useMutation({
    mutationFn: api.importAnimego,
    onSuccess: () => {
      toast(t('settings.importStarted', { name: 'AnimeGO' }))
      setProfile('')
      void client.invalidateQueries({ queryKey: ['import-status'] })
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  })
  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
            <RiLinkM className="size-[1.125rem]" />
          </span>
          <div className="min-w-0">
            <div className="font-medium">AnimeGO</div>
            <p className="text-xs text-muted-foreground">{t('settings.animego.hint')}</p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{t('settings.animego.note')}</p>
      </div>
      <form
        className="mt-auto flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (profile.trim()) start.mutate(profile.trim())
        }}
      >
        <Input value={profile} onChange={(e) => setProfile(e.target.value)} placeholder="https://animego.me/user/123456" inputMode="url" className="h-8 min-w-0 flex-1 text-[0.8125rem]" disabled={running} />
        <Button type="submit" variant="secondary" size="sm" loading={start.isPending} disabled={running || !profile.trim()}>
          {running ? <Spinner /> : <RiDownload2Fill />}
          {running ? t('settings.importRunning') : t('settings.animego.start')}
        </Button>
      </form>
    </Card>
  )
}

export function ImportTab({ welcome = false }: { welcome?: boolean }) {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const client = useQueryClient()
  const status = useQuery({ queryKey: ['import-status'], queryFn: api.importStatus, refetchInterval: (q) => (q.state.data?.running ? 2000 : false) })
  const isAdmin = useUser().role === 'admin'
  const runningRef = useRef<ImportSource | null>(null)

  useEffect(() => {
    const provider = params.get('provider') as ImportSource | null
    if (!provider) return
    const name = IMPORT_NAMES[provider] ?? provider
    if (params.get('error')) toast.error(t('settings.importFailed', { name }))
    else if (params.get('started')) {
      runningRef.current = provider
      toast(t('settings.importStarted', { name }))
    }
    setParams({}, { replace: true })
  }, [])

  useEffect(() => {
    const data = status.data
    if (!data) return
    const finished = runningRef.current
    runningRef.current = data.running
    if (data.failed) toast.error(t('settings.importFailed', { name: IMPORT_NAMES[data.failed] }))
    else if (finished && !data.running && data.last) {
      toast.success(t('settings.importDone', { name: IMPORT_NAMES[finished], imported: data.last.imported, updated: data.last.updated, skipped: data.last.skipped }))
      void client.invalidateQueries({ queryKey: ['list'] })
      void client.invalidateQueries({ queryKey: keys.home })
    }
  }, [status.data])

  const missing = IMPORT_PROVIDERS.filter((p) => status.data?.providers[p] === false)

  return (
    <>
      <Block title={t('settings.importTitle')} description={t('settings.importHint')}>
        {missing.length === IMPORT_PROVIDERS.length ? (
          <div className="mb-4 flex flex-col gap-3 rounded-xl bg-warning-soft p-4 sm:flex-row sm:items-center">
            <RiAlertFill className="size-5 shrink-0 text-warning" />
            <div className="flex-1 text-sm">
              <div className="font-medium">{t('settings.importMissing', { names: missing.map((p) => PROVIDER_NAMES[p]).join(', ') })}</div>
              <div className="mt-0.5 text-muted-foreground">{isAdmin ? <Trans i18nKey="settings.importMissingAdmin" components={{ code: <Code /> }} /> : t('settings.importMissingUser')}</div>
            </div>
            {isAdmin ? (
              <Button asChild variant="secondary" size="sm">
                <TLink to="/admin?tab=oauth">
                  <RiShieldFill />
                  {t('nav.admin')}
                </TLink>
              </Button>
            ) : null}
          </div>
        ) : null}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-3 [&>*]:min-w-0">
          {IMPORT_PROVIDERS.map((p) => {
            const enabled = status.data?.providers[p]
            return (
              <Card key={p} className="flex flex-col gap-4 p-4">
                <div className="flex items-center gap-3">
                  <ProviderIcon provider={p} />
                  <div className="min-w-0">
                    <div className="font-medium">{PROVIDER_NAMES[p]}</div>
                    {status.isPending ? (
                      <Badge size="sm" variant="neutral" className="mt-0.5">
                        <Spinner />
                        {t('admin.checking')}
                      </Badge>
                    ) : enabled === false ? (
                      <div className="flex items-center gap-1 text-xs text-warning">
                        <RiAlertFill className="size-3" />
                        {t('settings.notConfigured')}
                      </div>
                    ) : enabled ? (
                      <div className="flex items-center gap-1 text-xs text-success">
                        <RiCheckboxCircleFill className="size-3" />
                        {t('settings.configured')}
                      </div>
                    ) : null}
                  </div>
                </div>
                {status.data?.running === p ? (
                  <Button variant="secondary" size="sm" disabled className="mt-auto">
                    <Spinner />
                    <span className="truncate">{t('settings.importRunning')}</span>
                  </Button>
                ) : enabled ? (
                  <Button asChild variant="secondary" size="sm" className="mt-auto">
                    <a href={api.importStartUrl(p, welcome ? 'welcome' : undefined)}>
                      <RiDownload2Fill />
                      <span className="truncate">{t('settings.connect', { name: PROVIDER_NAMES[p] })}</span>
                    </a>
                  </Button>
                ) : (
                  <Button variant="secondary" size="sm" disabled className="mt-auto">
                    <RiDownload2Fill />
                    <span className="truncate">{t('settings.connect', { name: PROVIDER_NAMES[p] })}</span>
                  </Button>
                )}
              </Card>
            )
          })}
        </div>
        {status.data?.last ? (
          <p className="mt-3 text-[0.8125rem] text-muted-foreground">
            {t('settings.lastImport', { name: IMPORT_NAMES[status.data.last.provider], date: formatDate(status.data.last.createdAt, { dateStyle: 'medium', timeStyle: 'short' }) })}
          </p>
        ) : null}
      </Block>
      <Block title={t('settings.fileImportTitle')} description={t('settings.fileImportHint')}>
        <div className="grid gap-3 lg:grid-cols-2">
          <YoruImport />
          <SeanimeImport />
          <AnimegoImport running={status.data?.running === 'animego'} />
        </div>
      </Block>
      {welcome ? null : (
        <Block title={t('settings.exportTitle')} description={t('settings.exportHint')}>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {EXPORT_FORMATS.map((f) => {
              const Icon = EXPORT_ICONS[f]
              const name = exportFormatName(f)
              return (
                <Card key={f} className="flex flex-col gap-4 p-4">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
                      {f === 'yoru' ? <LogoMark size={24} /> : <Icon className="size-[1.125rem]" />}
                    </span>
                    <div className="min-w-0">
                      <div className="font-medium">{name}</div>
                      <p className="text-xs text-muted-foreground">{t(`settings.exportFormat.${f}`)}</p>
                    </div>
                  </div>
                  <Button asChild variant="secondary" size="sm" className="mt-auto">
                    <a href={api.exportUrl(f)} download>
                      <RiDownload2Fill />
                      {t('settings.download', { name })}
                    </a>
                  </Button>
                </Card>
              )
            })}
          </div>
        </Block>
      )}
    </>
  )
}
