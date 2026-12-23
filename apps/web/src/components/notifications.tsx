import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { DataSourceId, Notification, SocialNotification } from '@yoru/shared'
import { Badge, Button, Image, Mascot, Popover, PopoverContent, PopoverTrigger, Skeleton, StatusDot, Tooltip, cn } from '@yoru/ui'
import { RiCheckDoubleFill, RiDeleteBin6Fill, RiNotification3Fill, RiSparkling2Fill } from '@remixicon/react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { relativeTime } from '../lib/format'
import { keys, useUser } from '../lib/queries'
import { cue } from '../lib/sounds'
import { Fragment, useEffect, useRef, useState } from 'react'
import { TLink } from './transition-link'
import { AnimeTitle, animePath } from '../lib/anime-title'
import { RailLabel, RailTip, useRailButton } from './rail'
import { UserAvatar, nameOf } from './user-avatar'
import { SOURCE_NAMES } from './source-logo'


function useUnread() {
  return useQuery({ queryKey: keys.notificationsUnread, queryFn: api.unreadNotifications, refetchInterval: 60_000, refetchIntervalInBackground: true, refetchOnWindowFocus: true }).data?.unread
}

export function useNotificationSound() {
  const previous = useRef<number | null>(null)
  const unread = useUnread()
  useEffect(() => {
    if (unread === undefined) return
    if (previous.current !== null && unread > previous.current) cue('notifications', 'ping')
    previous.current = unread
  }, [unread])
}

function socialLink(n: SocialNotification) {
  if (n.type === 'release') return '/changelog'
  if (n.type === 'friend_request') return '/friends'
  if (n.type === 'friend_accepted' || n.type === 'invite_accepted') return `/u/${n.actor.username}`
  if (n.type === 'recommendation' && n.malId) return animePath(n.malId)
  if (n.type === 'room_invite' && n.text) return `/together/${n.text}`
  const comment = n.type === 'comment' && n.refId ? `&comment=${n.refId}` : ''
  if (n.target?.type === 'note' && n.malId) return `${animePath(n.malId)}?note=${n.target.id}${comment}`
  if (n.target?.type === 'event') return `/feed?event=${n.target.id}${comment}`
  return '/feed'
}

const ROW = 'flex gap-3 rounded-lg px-2.5 py-2.5 transition-colors hover:bg-muted'

type Entry = { kind: 'episode'; n: Notification; list: Notification[]; createdAt: string } | { kind: 'social'; n: SocialNotification; createdAt: string }

function groupEntries(items: Notification[], social: SocialNotification[]): Entry[] {
  const groups = new Map<string, Notification[]>()
  for (const n of items) {
    const key = n.type === 'sequel' || n.type === 'recap' ? `id:${n.id}` : `${n.type}:${n.malId}:${n.episode}`
    groups.set(key, [...(groups.get(key) ?? []), n])
  }
  return [
    ...[...groups.values()].map((list) => {
      const n = list.reduce((a, b) => (b.createdAt > a.createdAt ? b : a))
      return { kind: 'episode' as const, n, list: list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)), createdAt: n.createdAt }
    }),
    ...social.map((n) => ({ kind: 'social' as const, n, createdAt: n.createdAt })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

function section(iso: string) {
  const time = Date.parse(iso)
  if (time >= new Date().setHours(0, 0, 0, 0)) return 'today'
  return Date.now() - time < 7 * 86_400_000 ? 'week' : 'earlier'
}

function Time({ iso }: { iso: string }) {
  return <span className="shrink-0 font-mono text-[0.6875rem] text-subtle-foreground">{relativeTime(iso)}</span>
}

function EpisodeItem({ n, list, onOpen }: { n: Notification; list: Notification[]; onOpen: () => void }) {
  const me = useUser()
  const { t } = useTranslation()
  const unread = list.some((x) => !x.readAt)
  return (
    <TLink
      to={n.type === 'recap' ? `/u/${me.username}/recap/${n.episode}` : n.kind === 'raw' ? animePath(n.malId) : `${animePath(n.malId)}?episode=${n.episode}&kind=${n.kind}`}
      onClick={onOpen}
      className={cn(ROW, !unread && 'opacity-60')}
    >
      {n.type === 'recap' ? (
        <span className="grid h-14 w-10 shrink-0 place-items-center rounded-md bg-accent-soft text-accent">
          <RiSparkling2Fill className="size-5" />
        </span>
      ) : n.imageUrl ? (
        <Image src={n.imageUrl} alt="" className="h-14 w-10 shrink-0 rounded-md object-cover" loading="lazy" />
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          {unread ? <StatusDot tone="accent" className="self-center" /> : null}
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{n.type === 'recap' ? t('recap.titleYear', { year: n.episode }) : <AnimeTitle anime={n.titles} />}</span>
          <Time iso={n.createdAt} />
        </div>
        <div className="mt-0.5 text-[0.8125rem] text-muted-foreground">{n.type === 'recap' ? t('notifications.recap') : n.type === 'sequel' ? t('notifications.sequel') : n.type === 'premiere' ? t('notifications.premiere') : n.type === 'aired' ? t('notifications.aired', { episode: n.episode }) : t('notifications.released', { episode: n.episode })}</div>
        {n.type === 'recap' ? null : (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            {n.type === 'premiere' || n.type === 'sequel' ? (
              <Badge size="sm" variant="accent">
                {t(n.type === 'sequel' ? 'notifications.sequelBadge' : 'notifications.premiereBadge')}
              </Badge>
            ) : null}
            {n.type === 'sequel'
              ? null
              : list.map((x) => {
                  const source = x.source ? (SOURCE_NAMES[x.source as DataSourceId] ?? x.source) : null
                  const line = (
                    <span className="min-w-0 truncate">
                      <span className={x.kind === 'sub' ? 'text-info' : x.kind === 'voice' ? 'text-warning' : 'text-muted-foreground'}>{x.kind === 'raw' ? t('notifications.airedBadge') : t(`notifications.${x.kind}`)}</span>
                      {x.author ?? source ? <span className="text-subtle-foreground"> {x.author ?? source}</span> : null}
                    </span>
                  )
                  return x.author && source ? (
                    <Tooltip key={x.id} content={source}>
                      {line}
                    </Tooltip>
                  ) : (
                    <Fragment key={x.id}>{line}</Fragment>
                  )
                })}
          </div>
        )}
      </div>
    </TLink>
  )
}

function SocialItem({ n, onOpen }: { n: SocialNotification; onOpen: () => void }) {
  const { t } = useTranslation()
  const text = t(`notifications.social.${n.type}`, { name: nameOf(n.actor), emoji: n.text ?? '', version: n.text ?? '' })
  const anime = n.titles ? <AnimeTitle anime={n.titles} /> : null
  const [head, sub] = n.type === 'release' ? [text, t('notifications.releaseHint')] : n.type === 'recommendation' && anime ? [anime, text] : [text, anime]
  const strong = n.type === 'release' || (n.type === 'recommendation' && anime)
  return (
    <TLink to={socialLink(n)} onClick={onOpen} className={cn(ROW, n.readAt && 'opacity-60')}>
      {n.type === 'release' ? (
        <span className="grid h-14 w-10 shrink-0 place-items-center rounded-md bg-accent-soft">
          <Mascot mood="happy" size={28} animated={false} />
        </span>
      ) : n.imageUrl ? (
        <span className="relative h-14 w-10 shrink-0">
          <Image src={n.imageUrl} alt="" className="size-full rounded-md object-cover" loading="lazy" />
          <UserAvatar user={n.actor} className="absolute -bottom-1 -right-1 size-5 text-[0.625rem] ring-2 ring-popover" />
        </span>
      ) : (
        <UserAvatar user={n.actor} className="size-10" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          {!n.readAt ? <StatusDot tone="accent" className="self-center" /> : null}
          <span className={cn('min-w-0 flex-1 text-sm', strong && 'truncate font-medium')}>{head}</span>
          <Time iso={n.createdAt} />
        </div>
        {sub ? <div className="mt-0.5 truncate text-[0.8125rem] text-muted-foreground">{sub}</div> : null}
        {n.type !== 'reaction' && n.type !== 'room_invite' && n.type !== 'release' && n.text ? <p className="mt-1 line-clamp-2 text-[0.8125rem] text-muted-foreground">{n.text}</p> : null}
      </div>
    </TLink>
  )
}

export function NotificationsPopover({ side = 'bottom', rail = false }: { side?: 'top' | 'bottom' | 'left' | 'right'; rail?: boolean }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const unread = useUnread() ?? 0
  const { data } = useQuery({ queryKey: [...keys.notificationsList, unread], queryFn: api.notifications, enabled: open, staleTime: 0, placeholderData: keepPreviousData })
  const refresh = () => client.invalidateQueries({ queryKey: keys.notifications })
  const readAll = useMutation({ mutationFn: () => api.readNotifications(), onSuccess: refresh })
  const clear = useMutation({ mutationFn: api.clearNotifications, onSuccess: refresh })
  const readMany = useMutation({ mutationFn: (ids: number[]) => api.readNotifications({ ids }), onSuccess: refresh })
  const readSocial = useMutation({ mutationFn: (id: number) => api.readNotifications({ socialIds: [id] }), onSuccess: refresh })
  const entries = groupEntries(data?.items ?? [], data?.social ?? [])
  const railButton = useRailButton()

  const trigger = (
    <PopoverTrigger asChild>
        <Button
          variant="secondary"
          size="icon"
          aria-label={t('notifications.title')}
          className={rail ? railButton + ' bg-transparent hover:bg-transparent' : 'relative rounded-full'}
        >
          <RiNotification3Fill />
          {rail ? <RailLabel>{t('notifications.title')}</RailLabel> : null}
          {unread ? (
            <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-accent px-1 font-mono text-[0.625rem] font-semibold leading-4 text-accent-foreground">
              {unread > 99 ? '99+' : unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
  )

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {rail && side !== 'bottom' ? (
        <RailTip label={t('notifications.title')} side={side}>
          {trigger}
        </RailTip>
      ) : (
        trigger
      )}
      <PopoverContent className="w-[min(24rem,calc(100vw-1.5rem))] p-0" side={side} align="end" collisionPadding={12}>
        <div className="flex items-center justify-between px-3 pb-1 pt-2.5">
          <span className="px-1 text-sm font-medium">{t('notifications.title')}</span>
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => readAll.mutate()} disabled={!unread}>
              <RiCheckDoubleFill />
              {t('notifications.readAll')}
            </Button>
            <Button size="icon-sm" variant="ghost" onClick={() => clear.mutate()} disabled={!entries.length} aria-label={t('notifications.clear')}>
              <RiDeleteBin6Fill />
            </Button>
          </div>
        </div>
        <div className="flex max-h-[60vh] flex-col gap-0.5 overflow-y-auto p-1.5">
          {!data ? (
            Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex gap-3 px-2.5 py-2.5">
                <Skeleton className="h-14 w-10 shrink-0 rounded-md" />
                <div className="flex flex-1 flex-col gap-1.5 pt-1">
                  <Skeleton className="h-4 w-3/4 rounded-md" />
                  <Skeleton className="h-3 w-1/2 rounded-md" />
                </div>
              </div>
            ))
          ) : !entries.length ? (
            <div className="flex flex-col items-center gap-2 px-6 py-10 text-center text-sm text-muted-foreground">
              <Mascot mood="sleepy" size={44} />
              {t('notifications.empty')}
            </div>
          ) : (
            entries.map((entry, i) => {
              const part = section(entry.createdAt)
              const title = i === 0 || section(entries[i - 1]?.createdAt ?? '') !== part ? <div className="px-2.5 pb-1 pt-2 text-[0.6875rem] font-medium uppercase tracking-wide text-subtle-foreground">{t(`notifications.sections.${part}`)}</div> : null
              if (entry.kind === 'social')
                return (
                  <Fragment key={`s${entry.n.id}`}>
                    {title}
                    <SocialItem n={entry.n} onOpen={() => !entry.n.readAt && readSocial.mutate(entry.n.id)} />
                  </Fragment>
                )
              const ids = entry.list.filter((n) => !n.readAt).map((n) => n.id)
              return (
                <Fragment key={entry.n.id}>
                  {title}
                  <EpisodeItem n={entry.n} list={entry.list} onOpen={() => ids.length && readMany.mutate(ids)} />
                </Fragment>
              )
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
