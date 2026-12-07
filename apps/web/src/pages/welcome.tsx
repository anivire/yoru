import { Button, Logo, Mascot, Segmented, cn } from '@yoru/ui'
import { RiArrowLeftSLine, RiArrowRightSLine, RiCheckFill } from '@remixicon/react'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useSearchParams } from 'react-router'
import { Page } from '../components/app-shell'
import { TitleLanguagePicker } from '../components/appearance-panel'
import { ImportTab } from '../components/import-settings'
import { Flag, LANGUAGES, useChangeLanguage } from '../components/language'
import { NavPositionSettings, NavigationSettings } from '../components/layout-settings'
import { KindPicker } from '../components/player-settings'
import { ProfileEditor } from '../components/profile-settings'
import { Block } from '../components/settings-block'
import { SchemePicker, ThemePicker } from '../components/theme-picker'
import { TLink } from '../components/transition-link'
import { nameOf } from '../components/user-avatar'
import { useUser } from '../lib/queries'
import { readStorage, writeStorage } from '../lib/storage'
import { useDocumentTitle } from '../lib/title'

const STEPS = ['language', 'look', 'navigation', 'player', 'profile', 'import'] as const
type Step = (typeof STEPS)[number]

function StepContent({ step }: { step: Step }) {
  const { t } = useTranslation()
  const user = useUser()
  const changeLanguage = useChangeLanguage()
  const blocks: Record<Step, ReactNode> = {
    language: (
      <>
        <Block title={t('settings.language')} description={t('settings.languageHint')}>
          <Segmented value={user.locale} onChange={changeLanguage} options={LANGUAGES.map((l) => ({ ...l, icon: <Flag locale={l.value} /> }))} />
        </Block>
        <Block title={t('settings.titleLanguage.title')} description={t('settings.titleLanguage.hint')}>
          <TitleLanguagePicker />
        </Block>
      </>
    ),
    look: (
      <>
        <Block title={t('settings.colorScheme')}>
          <SchemePicker />
        </Block>
        <Block title={t('settings.themes')}>
          <ThemePicker />
        </Block>
      </>
    ),
    navigation: (
      <>
        <Block title={t('settings.navPosition.title')} description={t('settings.navPosition.hint')} className="hidden md:block">
          <NavPositionSettings />
        </Block>
        <Block title={t('settings.navigation')} description={t('settings.navigationHint')}>
          <NavigationSettings />
        </Block>
      </>
    ),
    player: (
      <Block title={t('settings.playerPrefs.kind')} description={t('settings.playerPrefs.kindHint')}>
        <KindPicker />
      </Block>
    ),
    profile: <ProfileEditor />,
    import: <ImportTab welcome />,
  }
  return blocks[step]
}

function Stepper({ current, onSelect }: { current: number; onSelect: (index: number) => void }) {
  const { t } = useTranslation()
  return (
    <ol className="flex flex-wrap items-center justify-center gap-x-2 gap-y-2">
      {STEPS.map((step, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={step} className="flex items-center gap-2">
            {i > 0 ? <span aria-hidden className="h-px w-6 bg-foreground/15" /> : null}
            <button
              type="button"
              onClick={() => onSelect(i)}
              aria-current={active ? 'step' : undefined}
              className={cn(
                'inline-flex cursor-pointer items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-medium transition-colors',
                active ? 'bg-accent-soft text-accent' : done ? 'text-foreground hover:bg-muted' : 'text-subtle-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <span className={cn('grid size-6 place-items-center rounded-full text-xs', active ? 'bg-accent text-accent-foreground' : done ? 'bg-success-soft text-success' : 'bg-foreground/[0.06]')}>
                {done ? <RiCheckFill className="size-3.5" /> : i + 1}
              </span>
              {t(`welcome.labels.${step}`)}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

export function WelcomePage() {
  const { t } = useTranslation()
  const user = useUser()
  const [params] = useSearchParams()
  const [index, setIndex] = useState(() => Math.max(0, STEPS.indexOf(params.get('step') as Step)))
  const step = STEPS[index] ?? 'language'
  const last = index === STEPS.length - 1
  useDocumentTitle(t('welcome.title'))
  const pendingKey = `yoru:welcome:${user.id}`
  const close = () => writeStorage(pendingKey, '')
  const go = (next: number) => {
    setIndex(next)
    window.scrollTo({ top: 0 })
  }

  if (!readStorage(pendingKey)) return <Navigate to="/" replace />

  return (
    <Page className="flex min-h-dvh flex-col pt-2 sm:pt-2 [--page-max:56rem]">
      <div className="mb-6 flex h-12 items-center justify-between gap-4 sm:h-14">
        <Logo />
        <Button asChild variant="ghost">
          <TLink to="/" onClick={close}>
            {t('welcome.skip')}
          </TLink>
        </Button>
      </div>
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <Mascot mood="happy" size={72} />
        <h1 className="text-2xl font-semibold tracking-tight">{t('welcome.intro.title', { name: nameOf(user) })}</h1>
        <p className="max-w-xl text-sm text-muted-foreground">{t('welcome.intro.hint')}</p>
      </div>
      <div className="mb-10">
        <Stepper current={index} onSelect={go} />
      </div>
      <div key={step} className="animate-fade flex-1">
        <p className="mb-6 text-sm text-muted-foreground">{t(`welcome.steps.${step}.hint`)}</p>
        <StepContent step={step} />
      </div>
      <div className="mt-10 flex items-center gap-2 border-t border-border pt-5">
        <Button variant="ghost" onClick={() => go(index - 1)} disabled={index === 0}>
          <RiArrowLeftSLine />
          {t('welcome.back')}
        </Button>
        {last ? (
          <Button asChild variant="accent" className="ml-auto">
            <TLink to="/" onClick={close}>
              {t('welcome.finish')}
            </TLink>
          </Button>
        ) : (
          <Button variant="accent" className="ml-auto" onClick={() => go(index + 1)}>
            {t('welcome.next')}
            <RiArrowRightSLine />
          </Button>
        )}
      </div>
    </Page>
  )
}
