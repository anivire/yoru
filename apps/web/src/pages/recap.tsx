import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { AnimeSummary, RecapData, UserCard } from '@yoru/shared'
import { Button, EmptyState, Image, Segmented, Skeleton, Tooltip, cn, toast } from '@yoru/ui'
import {
  RiArrowRightLine,
  RiArrowDownLine,
  RiArrowUpLine,
  RiCalendar2Fill,
  RiCheckboxCircleFill,
  RiChat3Fill,
  RiEmotionHappyFill,
  RiFireFill,
  RiFlagFill,
  RiFlashlightFill,
  RiGroupFill,
  RiHistoryFill,
  RiLinkM,
  RiMoonClearFill,
  RiNewsFill,
  RiPlayCircleFill,
  RiPriceTag3Fill,
  RiQuillPenFill,
  RiScales3Fill,
  RiSendPlaneFill,
  RiSparkling2Fill,
  RiStackFill,
  RiSunFill,
  RiTimeFill,
  RiTrophyFill,
} from '@remixicon/react'
import { type ReactNode, useEffect, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { Score } from '../components/anime-cards'
import { relativeTime, seasonLabel, typeLabel } from '../lib/format'
import { RecapBackdrop } from '../components/recap-widget'
import { Page, Section } from '../components/app-shell'
import { TLink } from '../components/transition-link'
import { UserAvatar, nameOf } from '../components/user-avatar'
import { NoteBody } from '../components/notes'
import { api } from '../lib/api'
import { AnimeTitle, animePath, useAnimeTitle } from '../lib/anime-title'
import { useUser } from '../lib/queries'
import { useDocumentTitle } from '../lib/title'

const COUNT_MS = 1200
const ACCENT_TEXT = 'bg-gradient-to-r from-accent to-[color-mix(in_oklab,var(--accent),white_35%)] bg-clip-text text-transparent'

function useFormat() {
  const { i18n } = useTranslation()
  const lang = i18n.language
  return {
    number: (value: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(value),
    decimal: (value: number) => new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value),
    percent: (ratio: number) => new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 }).format(Math.abs(ratio)),
    month: (month: number, style: 'long' | 'narrow' = 'long') => new Intl.DateTimeFormat(lang, { month: style }).format(new Date(2024, month - 1, 15)),
    day: (date: string) => new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long' }).format(new Date(`${date}T12:00:00`)),
    weekday: (index: number) => {
      const name = new Intl.DateTimeFormat(lang, { weekday: 'long' }).format(new Date(2024, 0, 1 + index))
      return name.charAt(0).toUpperCase() + name.slice(1)
    },
  }
}

function CountUp({ value, format }: { value: number; format: (value: number) => string }) {
  const [current, setCurrent] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCurrent(value)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / COUNT_MS)
      setCurrent(Math.round(value * (1 - (1 - progress) ** 3)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return (
    <span className="tabular-nums">
      {format(current)}
    </span>
  )
}

function Hero({ data, self, name }: { data: RecapData; self: boolean; name: string }) {
  const { t } = useTranslation()
  const f = useFormat()
  const delta = data.previous?.minutes ? data.minutes / data.previous.minutes - 1 : null
  const top = data.top.slice(0, 3)
  return (
    <div className="@container relative isolate overflow-hidden rounded-3xl bg-surface p-5 sm:p-8">
      <RecapBackdrop top={top} />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(80%_90%_at_0%_100%,color-mix(in_oklab,var(--accent)_30%,transparent),transparent_60%)]" />
      <div className="min-w-0 sm:max-w-[60%]">
        <p className="text-xs font-semibold tracking-[0.08em] text-accent uppercase sm:text-[0.8125rem]">{t('recap.title')}</p>
        <h1 className="mt-2 text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">
          <Trans i18nKey={self ? 'recap.heading' : 'recap.headingOf'} values={{ year: data.year, name }} components={{ y: <span className={ACCENT_TEXT} /> }} />
        </h1>
        {data.minutes >= 24 * 60 ? (
          <p className="mt-4 max-w-sm text-sm text-foreground/80">
            {t('recap.equivalent', { days: t('recap.days', { count: Math.round(data.minutes / 1440) }), movies: t('recap.movies', { count: Math.round(data.minutes / 110) }) })}
          </p>
        ) : null}
        {data.inProgress ? <p className="mt-3 max-w-xs text-xs text-muted-foreground">{t('recap.inProgress')}</p> : null}
      </div>
      <div className="mt-6 grid w-fit grid-cols-[repeat(2,auto)] gap-2 whitespace-nowrap @4xl:flex">
        <HeroStat icon={<RiTimeFill className="text-accent" />} value={<CountUp value={Math.round(data.minutes / 60)} format={f.number} />} label={t('recap.hours')} />
        <HeroStat icon={<RiPlayCircleFill className="text-accent" />} value={f.number(data.episodes)} label={t('recap.episodesLabel', { count: data.episodes })} />
        <HeroStat icon={<RiStackFill className="text-info" />} value={f.number(data.titles)} label={t('recap.titlesLabel', { count: data.titles })} />
        <HeroStat icon={<RiCheckboxCircleFill className="text-success" />} value={f.number(data.completed)} label={t('recap.completed')} />
        {delta !== null && Math.abs(delta) >= 0.01 ? (
          <HeroStat
            icon={delta > 0 ? <RiArrowUpLine /> : <RiArrowDownLine />}
            value={`${delta > 0 ? '+' : '−'}${f.percent(delta)}`}
            label={t('recap.vsYear', { year: data.previous!.year })}
            className={cn('col-span-2', delta > 0 ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}
          />
        ) : null}
      </div>
    </div>
  )
}

function HeroStat({ icon, value, label, className }: { icon: ReactNode; value: ReactNode; label: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 rounded-xl bg-surface/90 px-3.5 py-2 text-sm text-muted-foreground [&_svg]:size-[1.125rem] [&_svg]:shrink-0', className && cn(className, '[&_*]:text-current'))}>
      {icon}
      <span className="text-lg font-bold tracking-tight text-foreground tabular-nums">{value}</span>
      {label}
    </span>
  )
}

function Months({ months }: { months: number[] }) {
  const { t } = useTranslation()
  const f = useFormat()
  const max = Math.max(1, ...months)
  const peak = months.indexOf(max)
  return (
    <Section title={t('recap.peakMonth', { month: f.month(peak + 1) })} hint={t('recap.peakMonthHint', { count: max })} icon={<RiCalendar2Fill />}>
      <div className="rounded-xl bg-surface p-4 sm:p-5">
        <div className="flex h-44 gap-1.5 pt-7 sm:h-52 sm:gap-2">
          {months.map((count, i) => {
            const height = count ? `max(6px, ${(count / max) * 100}%)` : '2px'
            return (
              <Tooltip key={i} content={`${f.month(i + 1)}: ${count}`}>
                <div className="flex h-full min-w-0 flex-1 flex-col items-center gap-2">
                  <div className="relative flex w-full flex-1 items-end justify-center">
                    <div className={cn('w-full rounded-lg', i === peak ? 'bg-gradient-to-t from-accent/60 to-accent' : 'bg-foreground/[0.1]')} style={{ height }} />
                    {count ? (
                      <span
                        className={cn('absolute tabular-nums whitespace-nowrap', i === peak ? 'rounded-full bg-accent px-2 py-0.5 text-[0.6875rem] font-bold text-accent-foreground' : 'text-[0.6875rem] text-muted-foreground')}
                        style={{ bottom: `calc(${height} + 0.375rem)` }}
                      >
                        {i === peak ? t('recap.episodesShort', { count }) : f.number(count)}
                      </span>
                    ) : null}
                  </div>
                  <span className={cn('text-[0.6875rem] uppercase', i === peak ? 'font-bold text-accent' : 'text-subtle-foreground')}>{f.month(i + 1, 'narrow')}</span>
                </div>
              </Tooltip>
            )
          })}
        </div>
      </div>
    </Section>
  )
}

function Top({ top, scoreTitle }: { top: RecapData['top']; scoreTitle?: string }) {
  const { t } = useTranslation()
  const [first, ...rest] = top
  if (!first) return null
  const title = scoreTitle ?? t('anime.yourScore')
  return (
    <Section title={t('recap.top')} hint={t('recap.topHint')} icon={<RiTrophyFill />}>
      <div className={cn('grid gap-3', rest.length && 'md:grid-cols-2')}>
        <PosterBanner anime={first.anime} eyebrow={t('recap.topFirst')} big>
          {first.score != null ? <Score value={first.score} colored title={title} /> : null}
          <span>{[t('recap.episodesShort', { count: first.episodes }), typeLabel(first.anime.type), seasonLabel(first.anime)].filter(Boolean).join(' · ')}</span>
        </PosterBanner>
        {rest.length ? (
          <ol className="flex flex-col gap-2">
            {rest.map((item, i) => (
              <li key={item.anime.malId} className="flex">
                <TLink to={animePath(item.anime.malId, item.anime.title)} className="group grid flex-1 grid-cols-[1.5rem_2.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-surface px-3 py-2 transition-colors hover:bg-muted">
                  <span className={cn('text-center text-lg font-bold tabular-nums', i < 2 ? 'text-accent' : 'text-muted-foreground')}>{i + 2}</span>
                  <span className="aspect-[2/3] overflow-hidden rounded-md bg-muted">{item.anime.imageUrl ? <Image src={item.anime.imageUrl} alt="" loading="lazy" className="size-full object-cover" /> : null}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold transition-colors group-hover:text-accent"><AnimeTitle anime={item.anime} /></span>
                    <span className="block truncate text-xs text-muted-foreground">{[t('recap.episodesShort', { count: item.episodes }), typeLabel(item.anime.type), seasonLabel(item.anime)].filter(Boolean).join(' · ')}</span>
                  </span>
                  {item.score != null ? <Score value={item.score} colored title={title} /> : null}
                </TLink>
              </li>
            ))}
          </ol>
        ) : null}
      </div>
    </Section>
  )
}

function PosterBanner({ anime, eyebrow, big, children }: { anime: AnimeSummary; eyebrow: string; big?: boolean; children: ReactNode }) {
  return (
    <TLink to={animePath(anime.malId, anime.title)} className={cn('group relative isolate flex items-end overflow-hidden rounded-xl bg-surface p-4 sm:p-5', big && 'min-h-64')}>
      {anime.imageUrl ? (
        <div aria-hidden className="absolute inset-y-0 right-0 -z-10 w-3/4 overflow-hidden opacity-60 [mask-image:linear-gradient(to_right,transparent,rgb(0_0_0/0.35)_45%,black_90%)]">
          <Image src={anime.imageUrl} alt="" className="size-full scale-110 object-cover object-[50%_25%] blur-sm transition-transform duration-500 group-hover:scale-115 group-hover:will-change-transform" />
        </div>
      ) : null}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(80%_90%_at_0%_100%,color-mix(in_oklab,var(--accent)_25%,transparent),transparent_60%)]" />
      <div className="flex min-w-0 items-end gap-4">
        <div className={cn('aspect-[2/3] shrink-0 overflow-hidden rounded-lg bg-muted shadow-lg shadow-black/30', big ? 'w-28 sm:w-32' : 'w-20 sm:w-24')}>{anime.imageUrl ? <Image src={anime.imageUrl} alt="" className="size-full object-cover" /> : null}</div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-xs font-semibold text-accent">{eyebrow}</span>
          <span className={cn('line-clamp-3 leading-tight font-bold tracking-tight', big ? 'text-xl' : 'text-lg')}><AnimeTitle anime={anime} /></span>
          <span className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-muted-foreground">{children}</span>
        </div>
      </div>
    </TLink>
  )
}

function Genres({ data }: { data: RecapData }) {
  const { t } = useTranslation()
  const genres = data.genres
  const genre = genres[0]?.name
  if (!genre) return null
  const previous = data.previous?.genre
  const hint = previous ? (previous === genre ? t('recap.sameGenre', { genre }) : t('recap.newGenre', { from: previous, year: data.previous!.year })) : t('recap.genreHint')
  const f = useFormat()
  return (
    <Section title={t('recap.genre', { genre })} hint={hint} icon={<RiPriceTag3Fill />}>
      <div className={cn('grid gap-3', genres.length > 1 && 'md:grid-cols-2')}>
        <div className="relative isolate flex min-h-48 flex-col justify-end gap-1 overflow-hidden rounded-xl bg-surface p-4 sm:p-5">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(80%_90%_at_0%_100%,color-mix(in_oklab,var(--accent)_25%,transparent),transparent_60%)]" />
          <span className="text-6xl leading-none font-black tracking-tighter text-accent tabular-nums">{f.percent(genres[0]!.share)}</span>
          <span className="mt-1 text-2xl font-bold tracking-tight">{genre}</span>
          <span className="text-[0.8125rem] text-muted-foreground">{t('recap.genreShare')}</span>
        </div>
        {genres.length > 1 ? (
          <ul className="flex flex-col gap-2">
            {genres.slice(1).map((g) => (
              <li key={g.name} className="flex flex-1 items-center justify-between gap-3 rounded-xl bg-surface px-4 py-3 text-sm">
                <span className="truncate">{g.name}</span>
                <span className="font-semibold tabular-nums">{f.percent(g.share)}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Section>
  )
}

const TONES = {
  accent: ['bg-accent-soft text-accent', 'text-accent'],
  info: ['bg-info-soft text-info', 'text-info'],
  success: ['bg-success-soft text-success', 'text-success'],
  warning: ['bg-warning-soft text-warning', 'text-warning'],
  danger: ['bg-danger-soft text-danger', 'text-danger'],
} as const

type Fact = { key: string; icon: ReactNode; tone: keyof typeof TONES; title: ReactNode; hint: ReactNode; value?: string }

function FactIcon({ fact }: { fact: Fact }) {
  return <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl [&_svg]:size-[1.125rem]', TONES[fact.tone][0])}>{fact.icon}</span>
}

function Bento({ lead, facts = [], children }: { lead: Fact; facts?: Fact[]; children?: ReactNode }) {
  return (
    <div className={cn('grid gap-3', (facts.length || children) && 'md:grid-cols-2')}>
      <div className="relative isolate flex min-h-48 flex-col justify-end gap-3 overflow-hidden rounded-xl bg-surface p-4 sm:p-5">
        <div aria-hidden className={cn('pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(80%_90%_at_0%_100%,color-mix(in_oklab,currentColor_22%,transparent),transparent_60%)]', TONES[lead.tone][1])} />
        <FactIcon fact={lead} />
        <div className="min-w-0">
          {lead.value ? <div className={cn('text-6xl leading-none font-black tracking-tighter tabular-nums', TONES[lead.tone][1])}>{lead.value}</div> : null}
          <div className={cn(lead.value ? 'mt-2 text-lg font-semibold tracking-tight' : cn('text-4xl leading-tight font-black tracking-tight', TONES[lead.tone][1]))}>{lead.title}</div>
          <div className="mt-1 text-[0.8125rem] text-muted-foreground">{lead.hint}</div>
        </div>
      </div>
      {children}
      {facts.length ? (
        <div className={cn('grid gap-3', facts.length > 2 && 'sm:grid-cols-2 [&>:last-child:nth-child(odd)]:sm:col-span-2')}>
          {facts.map((fact) => (
            <div key={fact.key} className="flex min-w-0 flex-col justify-center gap-3 rounded-xl bg-surface p-4">
              <FactIcon fact={fact} />
              <div className="min-w-0">
                <div className="font-semibold tracking-tight">
                  {fact.value ? `${fact.value} ` : null}
                  {fact.title}
                </div>
                <div className="text-[0.8125rem] text-muted-foreground">{fact.hint}</div>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function Habits({ habits, fresh }: { habits: RecapData['habits']; fresh: RecapData['fresh'] }) {
  const { t } = useTranslation()
  const f = useFormat()
  const title = useAnimeTitle()
  const percent = (share: number) => Math.round(share * 100)
  const facts: Fact[] = []
  if (habits.marathon) facts.push({ key: 'marathon', icon: <RiFlashlightFill />, tone: 'warning', value: f.number(habits.marathon.episodes), title: t('recap.marathon', { count: habits.marathon.episodes }), hint: t('recap.marathonHint', { date: f.day(habits.marathon.date) }) })
  if (habits.streak && habits.streak.days > 1) facts.push({ key: 'streak', icon: <RiFireFill />, tone: 'danger', value: f.number(habits.streak.days), title: t('recap.streak', { count: habits.streak.days }), hint: t('recap.streakHint', { date: f.day(habits.streak.end) }) })
  if (habits.nightShare !== null && habits.nightShare >= 0.5) facts.push({ key: 'owl', icon: <RiMoonClearFill />, tone: 'info', title: t('recap.owl'), hint: t('recap.owlHint', { percent: percent(habits.nightShare) }) })
  else if (habits.morningShare !== null && habits.morningShare >= 0.4) facts.push({ key: 'lark', icon: <RiSunFill />, tone: 'warning', title: t('recap.lark'), hint: t('recap.larkHint', { percent: percent(habits.morningShare) }) })
  else if (habits.peakHour !== null) facts.push({ key: 'hour', icon: <RiTimeFill />, tone: 'accent', title: t('recap.peakHour', { hour: String(habits.peakHour).padStart(2, '0') }), hint: t('recap.peakHourHint') })
  if (habits.weekday !== null) facts.push({ key: 'weekday', icon: <RiCalendar2Fill />, tone: 'success', title: f.weekday(habits.weekday), hint: t('recap.weekdayHint') })
  if (fresh) {
    const delay = fresh.fastest.minutes < 60 ? t('recap.inMinutes', { count: fresh.fastest.minutes }) : t('recap.inHours', { count: Math.round(fresh.fastest.minutes / 60) })
    facts.push({ key: 'fresh', icon: <RiNewsFill />, tone: 'accent', title: t('recap.freshEpisodes', { count: fresh.episodes }), hint: t('recap.freshHint') })
    facts.push({ key: 'fastest', icon: <RiFlagFill />, tone: 'info', title: t('recap.fastest', { delay }), hint: t('recap.fastestHint', { title: title(fresh.fastest.anime), episode: fresh.fastest.episode }) })
  }
  const [lead, ...rest] = facts
  if (!lead) return null
  return (
    <Section title={t('recap.habits')} icon={<RiTimeFill />}>
      <Bento lead={lead} facts={rest} />
    </Section>
  )
}

function TitleTile({ label, anime, note }: { label: string; anime: AnimeSummary; note: string }) {
  return (
    <TLink to={animePath(anime.malId, anime.title)} className="group flex min-w-0 items-center gap-3 rounded-xl bg-surface p-3 transition-colors hover:bg-muted">
      <div className="h-16 w-11 shrink-0 overflow-hidden rounded-md bg-muted">{anime.imageUrl ? <Image src={anime.imageUrl} alt="" className="h-full w-full object-cover" /> : null}</div>
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="truncate text-sm font-semibold transition-colors group-hover:text-accent"><AnimeTitle anime={anime} /></div>
        <div className="truncate text-xs text-muted-foreground">{note}</div>
      </div>
    </TLink>
  )
}

function Bookends({ bookends }: { bookends: RecapData['bookends'] }) {
  const { t } = useTranslation()
  const f = useFormat()
  if (!bookends) return null
  return (
    <Section title={t('recap.bookends')} hint={t('recap.bookendsHint')} icon={<RiHistoryFill />}>
      <div className="relative grid gap-3 sm:grid-cols-2">
        <PosterBanner anime={bookends.first.anime} eyebrow={t('recap.firstTitle')}>{f.day(bookends.first.date)}</PosterBanner>
        <PosterBanner anime={bookends.last.anime} eyebrow={t('recap.lastTitle')}>{f.day(bookends.last.date)}</PosterBanner>
        <span aria-hidden className="absolute top-1/2 left-1/2 z-10 grid size-9 -translate-1/2 rotate-90 place-items-center rounded-full bg-accent text-accent-foreground ring-4 ring-background sm:rotate-0 [&_svg]:size-5">
          <RiArrowRightLine />
        </span>
      </div>
    </Section>
  )
}

function Critic({ critic }: { critic: RecapData['critic'] }) {
  const { t } = useTranslation()
  const f = useFormat()
  if (!critic) return null
  const value = f.decimal(Math.abs(critic.diff))
  const verdict = Math.abs(critic.diff) < 0.3 ? t('recap.criticSame') : critic.diff < 0 ? t('recap.criticStricter', { value }) : t('recap.criticKinder', { value })
  return (
    <Section title={t('recap.critic')} hint={t('recap.criticHint', { count: critic.count })} icon={<RiScales3Fill />}>
      <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
        <div className="flex flex-col justify-center gap-1 rounded-xl bg-accent-soft p-4">
          <div className="text-lg font-semibold tracking-tight">{verdict}</div>
          <div className="text-[0.8125rem] text-foreground/80">{t('recap.criticNote')}</div>
        </div>
        {critic.find ? <TitleTile label={t('recap.find')} anime={critic.find.anime} note={t('recap.findNote', { score: critic.find.score, community: f.decimal(critic.find.community) })} /> : null}
      </div>
    </Section>
  )
}

function Eras({ eras }: { eras: RecapData['eras'] }) {
  const { t } = useTranslation()
  const title = useAnimeTitle()
  if (!eras) return null
  return (
    <Section title={t('recap.eras')} hint={t('recap.erasHint')} icon={<RiSparkling2Fill />}>
      <Bento
        lead={{ key: 'average', icon: <RiCalendar2Fill />, tone: 'accent', title: eras.averageYear, hint: t('recap.averageYear') }}
        facts={[
          { key: 'oldest', icon: <RiHistoryFill />, tone: 'warning', title: eras.oldest.anime.year ?? '', hint: t('recap.oldest', { title: title(eras.oldest.anime) }) },
          { key: 'fresh', icon: <RiSparkling2Fill />, tone: 'success', title: `${Math.round(eras.freshShare * 100)}%`, hint: t('recap.freshShare') },
        ]}
      />
    </Section>
  )
}

function Community({ community }: { community: RecapData['community'] }) {
  const { t } = useTranslation()
  const f = useFormat()
  if (!community) return null
  const cards = [
    {
      key: 'comments',
      icon: <RiChat3Fill />,
      tone: 'info',
      items: community.latestComments.map((c, i) => <CommunityComment key={i} author={community.author} comment={c} />),
    },
    {
      key: 'notes',
      icon: <RiQuillPenFill />,
      tone: 'accent',
      items: community.latestNotes.map((n, i) => (
        <div key={i} className="flex flex-col gap-3.5 rounded-lg bg-foreground/[0.03] p-4">
          <AnimeLine anime={n.anime} />
          <NoteBody note={n} />
        </div>
      )),
    },
    {
      key: 'reactions',
      icon: <RiEmotionHappyFill />,
      tone: 'warning',
      items: community.reactedEvents.map(({ item, reactions }) => <ReactedEvent key={item.id} item={item} reactions={reactions} />),
    },
    {
      key: 'recommendations',
      icon: <RiSendPlaneFill />,
      tone: 'success',
      items: community.latestRecommendations.map((r, i) => (
        <div key={i} className="flex flex-col gap-3.5 rounded-lg bg-foreground/[0.03] p-4">
          <AnimeLine anime={r.anime} />
          <div className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
            <UserAvatar user={r.friend} className="size-5 text-[0.625rem]" />
            {t('recap.recommendedTo', { name: nameOf(r.friend) })}
          </div>
          {r.message ? <p className="whitespace-pre-line break-words text-sm">{r.message}</p> : null}
        </div>
      )),
    },
  ] as const
  const shown = cards.filter((card) => community[card.key] > 0)
  return (
    <Section title={t('recap.community')} icon={<RiGroupFill />}>
      <div className={cn('grid gap-3', shown.length > 1 && 'md:grid-cols-2')}>
        {shown.map((card) => (
          <div key={card.key} className="flex min-w-0 flex-col gap-3 rounded-xl bg-surface p-4">
            <div className="flex items-center gap-3">
              <FactIcon fact={{ ...card, title: null, hint: null }} />
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-bold tabular-nums">{f.number(community[card.key])}</span>
                <span className="text-[0.8125rem] text-muted-foreground">{t(`recap.communityLabels.${card.key}`)}</span>
              </div>
            </div>
            {card.items.length ? <div className="flex flex-col gap-3">{card.items}</div> : null}
          </div>
        ))}
      </div>
    </Section>
  )
}

function CommunityComment({ author, comment }: { author: UserCard; comment: NonNullable<RecapData['community']>['latestComments'][number] }) {
  const { t } = useTranslation()
  const { anime, target } = comment
  const to = target.type === 'event' ? `/feed?event=${target.id}` : `${animePath(anime.malId, anime.title)}?note=${target.id}`
  return (
    <div className="flex flex-col gap-3.5 rounded-lg bg-foreground/[0.03] p-4">
      <TLink to={to} className="group flex min-w-0 items-center gap-2.5">
        <span className="h-10 w-7 shrink-0 overflow-hidden rounded bg-muted">{anime.imageUrl ? <Image src={anime.imageUrl} alt="" loading="lazy" className="size-full object-cover" /> : null}</span>
        <span className="min-w-0">
          <span className="block truncate text-[0.8125rem] font-semibold transition-colors group-hover:text-accent"><AnimeTitle anime={anime} /></span>
          <span className="block truncate text-xs text-muted-foreground">{t(target.type === 'event' ? 'recap.commentOnEvent' : 'recap.commentOnNote', { name: nameOf(target.owner) })}</span>
        </span>
      </TLink>
      <div className="flex gap-2.5">
        <UserAvatar user={author} className="size-7 shrink-0 text-xs" />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2 text-xs text-subtle-foreground">
            <span className="truncate text-[0.8125rem] font-semibold text-foreground">{nameOf(author)}</span>
            <Tooltip content={new Date(comment.createdAt).toLocaleString()}>
              <span className="shrink-0">{relativeTime(comment.createdAt)}</span>
            </Tooltip>
          </div>
          <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed">{comment.text}</p>
        </div>
      </div>
    </div>
  )
}

function ReactedEvent({ item, reactions }: NonNullable<RecapData['community']>['reactedEvents'][number]) {
  const { t } = useTranslation()
  const f = useFormat()
  const what =
    item.type === 'added' ? `${t('feed.added')} «${t(`status.${item.status}`)}»`
    : item.type === 'status' ? `${t('feed.status')} «${t(`status.${item.to}`)}»`
    : item.type === 'score' ? t('feed.score', { score: item.score })
    : item.type === 'episodes' ? (item.from === item.to ? t('feed.episode', { episode: item.to }) : t('feed.episodes', { from: item.from, to: item.to }))
    : t('feed.note')
  return (
    <div className="flex flex-col gap-3.5 rounded-lg bg-foreground/[0.03] p-4">
      <TLink to={`/feed?event=${item.id}`} className="group flex min-w-0 items-center gap-2.5">
        <span className="h-10 w-7 shrink-0 overflow-hidden rounded bg-muted">{item.anime.imageUrl ? <Image src={item.anime.imageUrl} alt="" loading="lazy" className="size-full object-cover" /> : null}</span>
        <span className="min-w-0">
          <span className="block truncate text-[0.8125rem] font-semibold transition-colors group-hover:text-accent"><AnimeTitle anime={item.anime} /></span>
          <span className="block truncate text-xs text-muted-foreground">{what}</span>
        </span>
      </TLink>
      <div className="flex flex-wrap gap-2">
        {reactions.map((r) => (
          <span key={r.emoji} className="inline-flex items-center gap-1.5 rounded-full bg-foreground/[0.05] px-2.5 py-1 text-sm">
            {r.emoji}
            <span className="font-semibold tabular-nums">{f.number(r.count)}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

function AnimeLine({ anime }: { anime: AnimeSummary }) {
  return (
    <TLink to={animePath(anime.malId, anime.title)} className="group flex min-w-0 items-center gap-2.5">
      <span className="h-10 w-7 shrink-0 overflow-hidden rounded bg-muted">{anime.imageUrl ? <Image src={anime.imageUrl} alt="" loading="lazy" className="size-full object-cover" /> : null}</span>
      <span className="truncate text-[0.8125rem] font-semibold transition-colors group-hover:text-accent"><AnimeTitle anime={anime} /></span>
    </TLink>
  )
}

function Friends({ friends }: { friends: RecapData['friends'] }) {
  const { t } = useTranslation()
  if (!friends.length) return null
  return (
    <Section title={t('recap.friends')} hint={t('recap.friendsHint')} icon={<RiGroupFill />}>
      <div className="flex flex-col gap-1 rounded-xl bg-surface p-2 sm:p-3">
        {friends.map((f) => (
          <TLink key={f.user.id} to={`/u/${f.user.username}`} className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-foreground/[0.04]">
            <UserAvatar user={f.user} className="size-10" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{nameOf(f.user)}</div>
              <div className="text-xs text-muted-foreground">{t('recap.common', { count: f.common })}</div>
            </div>
            {f.match !== null ? <span className="text-xl font-bold text-accent tabular-nums">{f.match}%</span> : <span className="text-xs text-subtle-foreground">{t('recap.fewScores')}</span>}
          </TLink>
        ))}
      </div>
    </Section>
  )
}

function RecapSkeleton() {
  return (
    <div className="flex flex-col gap-10">
      <Skeleton className="h-72 rounded-3xl sm:h-80" />
      <Skeleton className="h-52 rounded-xl" />
      <Skeleton className="h-80 rounded-xl" />
    </div>
  )
}

export function RecapView({ data, username, self, name }: { data: RecapData; username: string; self: boolean; name: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const copy = () => void navigator.clipboard?.writeText(window.location.href).then(() => toast.success(t('common.copied')))
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented size="sm" value={String(data.year)} onChange={(year) => navigate(`/u/${username}/recap/${year}`, { replace: true })} options={[...(data.years.length ? data.years : [data.year])].reverse().map((y) => ({ value: String(y), label: y }))} />
        <Button variant="secondary" size="sm" onClick={copy}>
          <RiLinkM />
          {t('recap.share')}
        </Button>
      </div>
      <Hero data={data} self={self} name={name} />
      <div className="mt-10">
        <Months months={data.months} />
        <Top top={data.top} scoreTitle={self ? undefined : t('anime.userScore', { name })} />
        <Bookends bookends={data.bookends} />
        <Genres data={data} />
        <Critic critic={data.critic} />
        <Eras eras={data.eras} />
        <Habits habits={data.habits} fresh={data.fresh} />
        <Friends friends={data.friends} />
        <Community community={data.community} />
      </div>
      <div className="mt-10 flex justify-center">
        <Button asChild variant="ghost" size="sm">
          <TLink to={`/u/${username}?tab=stats`}>{t('recap.allStats')}</TLink>
        </Button>
      </div>
    </>
  )
}

export function RecapPage() {
  const { t } = useTranslation()
  const params = useParams()
  const username = params.username ?? ''
  const year = Number(params.year) || null
  const user = useUser()
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  const recap = useQuery({ queryKey: ['profile', username, 'recap', year, tz], queryFn: () => api.profileRecap(username, year, tz), placeholderData: keepPreviousData })
  const profile = useQuery({ queryKey: ['profile', username], queryFn: () => api.profile(username) })
  const self = user.username === username
  const name = profile.data ? nameOf(profile.data.user) : username
  useDocumentTitle(recap.data ? t('recap.titleYear', { year: recap.data.year }) : t('recap.title'))
  return (
    <Page>
      <div className="grow-empty w-full">
        {recap.isPending ? (
          <RecapSkeleton />
        ) : recap.isError ? (
          <EmptyState mood="error" title={t('common.error')} description={recap.error.message} action={<Button onClick={() => recap.refetch()}>{t('common.retry')}</Button>} />
        ) : !recap.data ? (
          <EmptyState mood="sleepy" title={t('recap.empty')} description={t('recap.emptyHint')} />
        ) : (
          <RecapView data={recap.data} username={username} self={self} name={name} />
        )}
      </div>
    </Page>
  )
}
