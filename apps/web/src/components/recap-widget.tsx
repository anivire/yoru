import { useQuery } from '@tanstack/react-query'
import type { RecapTitle } from '@yoru/shared'
import { Button, Image, Skeleton, cn } from '@yoru/ui'
import { RiArrowRightSLine, RiCheckboxCircleFill, RiPlayCircleFill, RiStackFill, RiTimeFill } from '@remixicon/react'
import { Trans, useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { TLink } from './transition-link'

const ACCENT_TEXT = 'bg-gradient-to-r from-accent to-[color-mix(in_oklab,var(--accent),white_35%)] bg-clip-text text-transparent'

export function RecapWidget({ username, self, name }: { username: string; self: boolean; name: string }) {
  const { t, i18n } = useTranslation()
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  const recap = useQuery({ queryKey: ['profile', username, 'recap', null, tz], queryFn: () => api.profileRecap(username, null, tz) })
  if (recap.isPending) return <Skeleton className="h-48 rounded-2xl" />
  const data = recap.data
  if (!data) return null
  const n = (value: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 }).format(value)
  const stats = [
    { value: n(Math.round(data.minutes / 60)), label: t('recap.hours'), icon: <RiTimeFill className="text-accent" /> },
    { value: n(data.episodes), label: t('recap.episodesLabel', { count: data.episodes }), icon: <RiPlayCircleFill className="text-accent" /> },
    { value: n(data.titles), label: t('recap.titlesLabel', { count: data.titles }), icon: <RiStackFill className="text-info" /> },
    { value: n(data.completed), label: t('recap.completed'), icon: <RiCheckboxCircleFill className="text-success" /> },
  ]
  const top = data.top.slice(0, 3)
  return (
    <section className="relative isolate overflow-hidden rounded-2xl bg-surface p-5 sm:p-6">
      <RecapBackdrop top={top} />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(80%_90%_at_0%_100%,color-mix(in_oklab,var(--accent)_30%,transparent),transparent_60%)]" />
      <div className="@container min-w-0 sm:max-w-[55%]">
        <p className="text-xs font-semibold tracking-[0.08em] text-accent uppercase">{t('recap.title')}</p>
        <h2 className="mt-1.5 text-3xl leading-[1.05] font-bold tracking-tight">
          <Trans i18nKey={self ? 'recap.widgetHeading' : 'recap.headingOf'} values={{ year: data.year, name }} components={{ y: <span className={ACCENT_TEXT} /> }} />
        </h2>
        <div className="mt-4 grid w-fit grid-cols-[repeat(2,auto)] gap-2 text-[0.8125rem] whitespace-nowrap text-muted-foreground @xl:grid-cols-[repeat(4,auto)]">
          {stats.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5 rounded-lg bg-surface/90 px-2.5 py-1.5 [&_svg]:size-4 [&_svg]:shrink-0">
              {s.icon}
              <span className="text-sm font-semibold text-foreground tabular-nums">{s.value}</span>
              {s.label}
            </span>
          ))}
        </div>
        {data.inProgress ? <p className="mt-2 text-xs text-muted-foreground">{t('recap.widgetInProgress')}</p> : null}
        <Button asChild variant="accent" className="mt-5">
          <TLink to={`/u/${username}/recap/${data.year}`}>
            {t('recap.open')}
            <RiArrowRightSLine />
          </TLink>
        </Button>
      </div>
    </section>
  )
}

export function RecapBackdrop({ top }: { top: RecapTitle[] }) {
  if (!top.length) return null
  return (
    <div aria-hidden className="absolute inset-y-0 right-0 -z-10 hidden w-[75%] overflow-hidden opacity-70 [mask-image:linear-gradient(to_right,transparent,rgb(0_0_0/0.08)_25%,rgb(0_0_0/0.35)_50%,rgb(0_0_0/0.75)_72%,black_90%)] sm:block">
      <div className="flex size-full scale-110 blur-sm">
        {top.map((item, i) => (
          <div key={item.anime.malId} className={cn('relative flex-1', i > 0 && '-ml-[12%] [mask-image:linear-gradient(to_right,transparent,black_35%)]')}>
            {item.anime.imageUrl ? <Image src={item.anime.imageUrl} alt="" className="absolute inset-0 size-full object-cover object-[50%_25%]" /> : null}
          </div>
        ))}
      </div>
    </div>
  )
}
