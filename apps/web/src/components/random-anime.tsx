import { useQuery } from '@tanstack/react-query'
import type { AnimeSummary } from '@yoru/shared'
import { Button, Dialog, DialogContent, DialogTrigger, Image, Skeleton, Spinner, Tooltip, cn, toast } from '@yoru/ui'
import { RiBookmarkFill, RiDice5Fill, RiExternalLinkLine, RiRefreshLine } from '@remixicon/react'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { animePath, useAnimeTitle } from '../lib/anime-title'
import { api } from '../lib/api'
import { seasonLabel, typeLabel } from '../lib/format'
import { keys, useListMarks, useSaveEntry } from '../lib/queries'
import { type SearchParams, randomAnime } from '../lib/random-anime'
import { cue } from '../lib/sounds'
import { Score } from './anime-cards'
import { TextLine } from './skeletons'

const POSTER_REM = 8
const SLOT_REM = POSTER_REM + 0.75
const REEL_PICKS = 12
const REEL_LAPS = 3
const SPIN_MS = 4200
const PICK_MS = 350
const BUTTON_CLASS = 'h-11 rounded-xl px-3.5'

const offset = (index: number) => `translateX(calc(${-index * SLOT_REM}rem - ${POSTER_REM / 2}rem))`

function PlanButton({ malId }: { malId: number }) {
  const { t } = useTranslation()
  const marks = useListMarks()
  const save = useSaveEntry(malId)
  if (marks?.[malId]) return null
  return (
    <Button variant="secondary" size="sm" onClick={() => save.mutate({ status: 'planning' })}>
      <RiBookmarkFill />
      {t('search.toPlans')}
    </Button>
  )
}

function WinnerInfo({ anime }: { anime: AnimeSummary }) {
  const { t } = useTranslation()
  const title = useAnimeTitle()
  const details = useQuery({ queryKey: keys.anime(anime.malId), queryFn: () => api.anime(anime.malId), staleTime: 10 * 60_000 })
  const data = details.data?.anime
  const genres = (data?.genres.length ? data.genres : anime.genres).slice(0, 4)
  const meta = [typeLabel(anime.type), seasonLabel(anime), anime.episodes ? `${anime.episodes} ${t('common.episodes')}` : null].filter(Boolean)
  const main = title(anime)
  const secondary = [anime.title, data?.titleEnglish].find((v) => v && v !== main) ?? null
  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Tooltip content={main}>
            <div className="truncate text-[0.9375rem] font-semibold leading-snug">
              {main}
            </div>
          </Tooltip>
          <div className="h-4 truncate text-xs text-muted-foreground">{secondary}</div>
        </div>
        {anime.score ? <Score value={anime.score} surface="theme" className="h-6 shrink-0 bg-raised px-2 dark:bg-foreground/[0.1]" /> : null}
      </div>
      <div className="flex items-center gap-1 overflow-hidden text-xs text-muted-foreground">
        <span className="mr-1 shrink-0">{meta.join(' · ')}</span>
        {genres.map((g) => (
          <span key={g} className="inline-flex h-5 shrink-0 items-center rounded-full bg-raised px-2 text-[0.6875rem] font-medium text-foreground/80 dark:bg-foreground/[0.1]">
            {g}
          </span>
        ))}
      </div>
      {data?.synopsis ? (
        <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted-foreground">{data.synopsis}</p>
      ) : details.isFetching ? (
        <div className="mt-1 w-full text-xs leading-relaxed">
          <TextLine />
          <TextLine />
          <TextLine bar="w-2/3" />
        </div>
      ) : (
        <p className="mt-1 text-xs text-subtle-foreground">{details.isError ? t('search.synopsisFailed') : t('search.noSynopsis')}</p>
      )}
    </div>
  )
}

export function RandomWheel({ params }: { params: SearchParams }) {
  const { t } = useTranslation()
  const marks = useListMarks()
  const strip = useRef<HTMLDivElement>(null)
  const [reel, setReel] = useState<AnimeSummary[]>([])
  const [winner, setWinner] = useState<AnimeSummary | null>(null)
  const [spinning, setSpinning] = useState(false)
  const position = useRef(0)

  const slide = (el: HTMLElement, from: number, to: number, duration: number) => {
    for (const running of el.getAnimations()) running.cancel()
    position.current = to
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    return el.animate([{ transform: offset(from) }, { transform: offset(to) }], {
      duration: still ? 0 : duration,
      easing: 'cubic-bezier(0.12, 0.7, 0.18, 1)',
      fill: 'forwards',
    })
  }

  const choose = (index: number) => {
    const el = strip.current
    const anime = reel[index]
    if (!el || !anime || spinning || index === position.current) return
    slide(el, position.current, index, PICK_MS)
    setWinner(anime)
  }

  const spin = async () => {
    setSpinning(true)
    const previous = winner
    setWinner(null)
    try {
      const picks = (await randomAnime(params, marks)).slice(0, REEL_PICKS)
      const el = strip.current
      if (!picks.length || !el) {
        toast.error(t('search.nothing'))
        return
      }
      const next = [...(previous ? [previous] : []), ...Array.from({ length: REEL_LAPS }, () => picks).flat()]
      const target = next.length - picks.length + Math.floor(Math.random() * picks.length)
      flushSync(() => setReel(next))
      const animation = slide(el, 0, target, SPIN_MS)
      const slot = SLOT_REM * parseFloat(getComputedStyle(document.documentElement).fontSize)
      let last = 0
      const tick = () => {
        if (animation.playState !== 'running') return
        const passed = Math.floor(-new DOMMatrix(getComputedStyle(el).transform).m41 / slot)
        if (passed !== last) cue('interface', 'tick')
        last = passed
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
      await animation.finished
      cue('feedback', 'complete')
      setWinner(next[target] ?? null)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('common.error'))
    } finally {
      setSpinning(false)
    }
  }

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open && !spinning) void spin()
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary" className={BUTTON_CLASS}>
          <RiDice5Fill />
          {t('search.lucky')}
        </Button>
      </DialogTrigger>
      <DialogContent title={t('search.wheelTitle')} description={t('search.wheelHint')} className="w-[min(94vw,48rem)]">
        <div className="flex flex-col gap-4 px-6 pb-6 pt-2">
          <div className="relative h-[13rem] overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_20%,black_80%,transparent)]">
            <div ref={strip} className="absolute left-1/2 top-2 flex gap-3" style={{ transform: offset(0) }}>
              {reel.length
                ? reel.map((anime, i) => (
                    <button
                      key={i}
                      type="button"
                      disabled={spinning}
                      aria-label={anime.title}
                      onClick={() => choose(i)}
                      className={cn(
                        'aspect-[2/3] w-32 shrink-0 cursor-pointer overflow-hidden rounded-xl bg-muted transition-opacity duration-300 disabled:cursor-default',
                        winner && i !== position.current && 'opacity-40 hover:opacity-80',
                      )}
                    >
                      {anime.imageUrl ? <Image src={anime.imageUrl} alt="" fallback className="size-full object-cover" /> : null}
                    </button>
                  ))
                : Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="aspect-[2/3] w-32 shrink-0 rounded-xl" />)}
            </div>
            <div className={cn('pointer-events-none absolute left-1/2 top-2 aspect-[2/3] w-32 -translate-x-1/2 rounded-xl outline-3 outline-offset-2 outline-accent transition-opacity duration-200', !winner && 'opacity-0')} />
          </div>
          <div className="flex h-[10.5rem] overflow-hidden rounded-xl bg-field p-4">{winner ? <WinnerInfo anime={winner} /> : <Spinner className="m-auto" />}</div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" disabled={spinning} onClick={() => void spin()}>
              <RiRefreshLine />
              {t('search.spinAgain')}
            </Button>
            {winner ? (
              <>
                <span className="flex-1" />
                <PlanButton malId={winner.malId} />
                <Button asChild variant="accent" size="sm">
                  <a href={animePath(winner.malId, winner.title)} target="_blank" rel="noopener">
                    <RiExternalLinkLine />
                    {t('search.open')}
                  </a>
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
