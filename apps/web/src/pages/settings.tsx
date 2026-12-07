import { useMutation, useQuery } from '@tanstack/react-query'
import { Button, Card, CardContent, Code, Field, Input, Segmented, Skeleton, StepSlider, Switch, toast } from '@yoru/ui'
import { RiArrowUpDownFill, RiIdCardFill, RiLockFill, RiNotification3Fill, RiPaletteFill, RiPlayCircleFill, RiUser3Fill, RiVolumeUpFill } from '@remixicon/react'
import { type FormEvent, type ReactNode, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { Page, PageHeader } from '../components/app-shell'
import { SecretForm } from '../components/secret-form'
import { BackdropPicker, FeedScopePicker, HomeLayoutSettings, NavPositionSettings, NavigationSettings } from '../components/layout-settings'
import { SessionsList } from '../components/sessions'
import { Flag, LANGUAGES, useChangeLanguage } from '../components/language'
import { TitleLanguagePicker } from '../components/appearance-panel'
import { SchemePicker, ThemePicker } from '../components/theme-picker'
import { api } from '../lib/api'
import { useAppearance } from '../lib/appearance'
import { formatDate } from '../lib/format'
import { errorMessage, useUser } from '../lib/queries'
import { useDocumentTitle } from '../lib/title'

import { PlayerTab } from '../components/player-settings'
import { SoundsTab } from '../components/sound-settings'
import { DangerZone } from '../components/danger-zone'
import { ImportTab } from '../components/import-settings'
import { ProfileTab } from '../components/profile-settings'
import { ANIME365_LOGO } from '../lib/logos'
import { NotificationsTab } from '../components/notification-settings'
import { Block, useUpdateUser } from '../components/settings-block'

const TABS = ['appearance', 'player', 'sounds', 'profile', 'account', 'notifications', 'import'] as const
type Tab = (typeof TABS)[number]

const TAB_ICONS = { appearance: RiPaletteFill, player: RiPlayCircleFill, sounds: RiVolumeUpFill, profile: RiIdCardFill, account: RiUser3Fill, notifications: RiNotification3Fill, import: RiArrowUpDownFill } satisfies Record<Tab, unknown>

function AppearanceTab() {
  const { t } = useTranslation()
  const { pageWidth, setPageWidth, pageWidthOptions, expandSynopsis, setExpandSynopsis, friendAvatars, setFriendAvatars } = useAppearance()
  const user = useUser()
  const changeLanguage = useChangeLanguage()
  return (
    <>
      <Block title={t('settings.language')} description={t('settings.languageHint')}>
        <Segmented
          value={user.locale}
          onChange={changeLanguage}
          options={LANGUAGES.map((l) => ({ ...l, icon: <Flag locale={l.value} /> }))}
        />
      </Block>
      <Block title={t('settings.titleLanguage.title')} description={t('settings.titleLanguage.hint')}>
        <TitleLanguagePicker />
      </Block>
      <Block title={t('settings.layout')}>
        <Card className="py-1">
          <div className="hidden flex-col gap-3 px-5 py-4 md:flex">
            <span>
              <span className="block text-sm">{t('settings.pageWidth')}</span>
              <span className="block text-[0.8125rem] text-muted-foreground">{t('settings.pageWidthHint')}</span>
            </span>
            <StepSlider
              value={pageWidth}
              onChange={setPageWidth}
              label={t('settings.pageWidth')}
              options={pageWidthOptions.map((w) => ({ value: w.value, label: w.label }))}
            />
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3">
            <span>
              <span className="block text-sm">{t('settings.expandSynopsis')}</span>
              <span className="block text-[0.8125rem] text-muted-foreground">{t('settings.expandSynopsisHint')}</span>
            </span>
            <Switch checked={expandSynopsis} onCheckedChange={setExpandSynopsis} />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3">
            <span>
              <span className="block text-sm">{t('settings.friendAvatars')}</span>
              <span className="block text-[0.8125rem] text-muted-foreground">{t('settings.friendAvatarsHint')}</span>
            </span>
            <Switch checked={friendAvatars} onCheckedChange={setFriendAvatars} />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3">
            <span>
              <span className="block text-sm">{t('settings.feedScope')}</span>
              <span className="block text-[0.8125rem] text-muted-foreground">{t('settings.feedScopeHint')}</span>
            </span>
            <FeedScopePicker />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3">
            <span>
              <span className="block text-sm">{t('settings.backdrop.title')}</span>
              <span className="block text-[0.8125rem] text-muted-foreground">{t('settings.backdrop.hint')}</span>
            </span>
            <BackdropPicker />
          </div>
        </Card>
      </Block>
      <Block title={t('settings.homeLayout')} description={t('settings.homeLayoutHint')}>
        <HomeLayoutSettings />
      </Block>
      <Block title={t('settings.navPosition.title')} description={t('settings.navPosition.hint')} className="hidden md:block">
        <NavPositionSettings />
      </Block>
      <Block title={t('settings.navigation')} description={t('settings.navigationHint')}>
        <NavigationSettings />
      </Block>
      <Block title={t('settings.colorScheme')}>
        <SchemePicker />
      </Block>
      <Block title={t('settings.themes')}>
        <ThemePicker />
      </Block>
    </>
  )
}

function AccountInfoCard() {
  const { t } = useTranslation()
  const user = useUser()
  const info = useQuery({ queryKey: ['account-info'], queryFn: api.account })
  const none = <span className="text-subtle-foreground">{t('settings.accountInfo.none')}</span>
  const loading = <Skeleton className="ml-auto h-4 w-28 rounded-md" />
  const rows: [string, ReactNode][] = [
    [t('settings.accountInfo.role'), user.role === 'admin' ? t('nav.roleAdmin') : t('nav.roleUser')],
    [t('settings.accountInfo.id'), <span className="font-mono">#{user.id}</span>],
    [t('settings.accountInfo.createdAt'), formatDate(user.createdAt, { dateStyle: 'long', timeStyle: 'short' })],
    [t('settings.accountInfo.invitedBy'), info.data ? (info.data.invitedBy ?? none) : loading],
    [t('settings.accountInfo.lastLogin'), info.data ? (info.data.lastLoginAt ? formatDate(info.data.lastLoginAt, { dateStyle: 'long', timeStyle: 'short' }) : none) : loading],
  ]
  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-1.5">
        <span className="text-[0.8125rem] font-medium">{t('settings.accountInfo.username')}</span>
        <div className="flex h-9 cursor-default select-text items-center gap-2 rounded-lg bg-field px-3 text-sm font-medium">
          <RiLockFill className="size-4 shrink-0 text-subtle-foreground" />
          {user.username}
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

function AccountTab() {
  const { t } = useTranslation()
  const user = useUser()
  const update = useUpdateUser()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const password = useMutation({
    mutationFn: () => api.changePassword(current, next),
    onSuccess: () => {
      setCurrent('')
      setNext('')
      toast.success(t('settings.passwordChanged'))
    },
  })

  return (
    <>
      <Block title={t('settings.accountInfo.title')}>
        <AccountInfoCard />
      </Block>
      <Block title={t('settings.sessions.title')} description={t('settings.sessions.hint')}>
        <SessionsList />
      </Block>
      <Block title={t('settings.password')}>
        <Card>
          <CardContent>
            <form
              className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
              onSubmit={(e: FormEvent) => {
                e.preventDefault()
                password.mutate()
              }}
            >
              <Field label={t('settings.currentPassword')} error={password.error ? errorMessage(password.error, t) : undefined}>
                <Input type="password" autoComplete="current-password" placeholder={t('settings.currentPasswordPlaceholder')} value={current} onChange={(e) => setCurrent(e.target.value)} required />
              </Field>
              <Field label={t('settings.newPassword')}>
                <Input type="password" autoComplete="new-password" minLength={8} placeholder={t('settings.newPasswordPlaceholder')} value={next} onChange={(e) => setNext(e.target.value)} required />
              </Field>
              <Button type="submit" variant="secondary" loading={password.isPending}>
                {t('settings.changePassword')}
              </Button>
            </form>
          </CardContent>
        </Card>
      </Block>
      <Block title={t('settings.token')} description={<Trans i18nKey="settings.tokenHint" components={{ code: <Code /> }} />}>
        <Card className="flex flex-col gap-4 p-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-white">
              <img src={ANIME365_LOGO} alt="" className="size-7 object-contain" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-medium">Anime365</div>
              {user.hasOwnAnime365Token ? (
                <div className="text-xs text-success">{t('settings.tokenSet')}</div>
              ) : user.hasSharedAnime365Token ? (
                <div className="text-xs text-muted-foreground">{t('settings.tokenNotSet')}</div>
              ) : (
                <div className="text-xs text-danger">{t('settings.tokenMissing')}</div>
              )}
            </div>
          </div>
          <SecretForm
            placeholder="access_token"
            isSet={user.hasOwnAnime365Token}
            onSave={(v) => update.mutate({ anime365Token: v })}
            onClear={() => update.mutate({ anime365Token: null })}
            pending={update.isPending}
          />
        </Card>
      </Block>
      <Block title={t('settings.danger.title')} description={t('settings.danger.hint')}>
        <DangerZone />
      </Block>
    </>
  )
}

export function SettingsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { tab: raw } = useParams()
  const tab: Tab = TABS.includes(raw as Tab) ? (raw as Tab) : 'appearance'
  useDocumentTitle(`${t(`settings.${tab}`)} · ${t('settings.title')}`)
  return (
    <Page>
      <PageHeader title={t('settings.title')} />
      <Segmented
        value={tab}
        onChange={(v) => navigate(`/settings/${v}`, { replace: true })}
        options={TABS.map((v) => {
          const Icon = TAB_ICONS[v]
          return { value: v, label: t(`settings.${v}`), icon: <Icon /> }
        })}
        className="mb-8 grid w-full grid-cols-2 sm:inline-flex sm:w-auto"
      />
      <div key={tab} className="animate-fade">
        {tab === 'appearance' ? <AppearanceTab /> : null}
        {tab === 'player' ? <PlayerTab /> : null}
        {tab === 'sounds' ? <SoundsTab /> : null}
        {tab === 'profile' ? <ProfileTab /> : null}
        {tab === 'account' ? <AccountTab /> : null}
        {tab === 'notifications' ? <NotificationsTab /> : null}
        {tab === 'import' ? <ImportTab /> : null}
      </div>
    </Page>
  )
}

