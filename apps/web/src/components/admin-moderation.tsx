import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AnimeSummary, UserCard } from '@yoru/shared'
import { Button, Card, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, EmptyState, Segmented, Skeleton, Tooltip, toast } from '@yoru/ui'
import { RiChat3Fill, RiDeleteBin6Line, RiIdCardFill, RiMore2Fill, RiStickyNoteFill } from '@remixicon/react'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { AnimeTitle, animePath } from '../lib/anime-title'
import { relativeTime } from '../lib/format'
import { errorMessage } from '../lib/queries'
import { TLink } from './transition-link'
import { UserAvatar, nameOf } from './user-avatar'

type View = 'comments' | 'notes' | 'profiles'

function Row({ user, anime, createdAt, children, actions }: { user: UserCard; anime?: AnimeSummary | null; createdAt: string; children: ReactNode; actions: ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-5 py-3">
      <TLink to={`/u/${user.username}`} className="shrink-0">
        <UserAvatar user={user} className="size-8 text-xs" />
      </TLink>
      <div className="flex min-h-8 min-w-0 flex-1 flex-col justify-center">
        <div className="flex flex-wrap items-center gap-x-2 text-[0.8125rem]">
          <TLink to={`/u/${user.username}`} className="font-semibold transition-colors hover:text-accent">
            {nameOf(user)}
          </TLink>
          <span className="text-subtle-foreground">@{user.username}</span>
          {anime ? (
            <TLink to={animePath(anime.malId, anime.title)} className="min-w-0 truncate text-muted-foreground transition-colors hover:text-foreground">
              <AnimeTitle anime={anime} />
            </TLink>
          ) : null}
          <span className="text-xs text-subtle-foreground">{relativeTime(createdAt)}</span>
        </div>
        {children ? <div className="mt-0.5 whitespace-pre-line break-words text-sm">{children}</div> : null}
      </div>
      <div className="flex min-h-8 shrink-0 items-center gap-1">{actions}</div>
    </div>
  )
}

function List({ children }: { children: ReactNode }) {
  return <Card className="flex flex-col divide-y divide-border py-1">{children}</Card>
}

function useRefresh(view: View) {
  const client = useQueryClient()
  return () => void client.invalidateQueries({ queryKey: ['admin', 'moderation', view] })
}

function DeleteButton({ onClick, pending, label }: { onClick: () => void; pending: boolean; label: string }) {
  return (
    <Tooltip content={label}>
      <Button size="icon-sm" variant="ghost" className="hover:text-danger" aria-label={label} loading={pending} onClick={onClick}>
        <RiDeleteBin6Line />
      </Button>
    </Tooltip>
  )
}

function Comments() {
  const { t } = useTranslation()
  const refresh = useRefresh('comments')
  const list = useQuery({ queryKey: ['admin', 'moderation', 'comments'], queryFn: api.moderationComments })
  const remove = useMutation({ mutationFn: api.moderateDeleteComment, onSuccess: refresh, onError: (e) => toast.error(errorMessage(e, t)) })
  if (list.isPending) return <Skeleton className="h-24 rounded-xl" />
  if (!list.data?.length) return <EmptyState mood="sleepy" title={t('moderation.emptyComments')} />
  return (
    <List>
      {list.data.map((item) => (
        <Row key={item.id} user={item.user} anime={item.anime} createdAt={item.createdAt} actions={<DeleteButton label={t('notes.delete')} pending={remove.isPending && remove.variables === item.id} onClick={() => remove.mutate(item.id)} />}>
          {item.text}
        </Row>
      ))}
    </List>
  )
}

function Notes() {
  const { t } = useTranslation()
  const refresh = useRefresh('notes')
  const list = useQuery({ queryKey: ['admin', 'moderation', 'notes'], queryFn: api.moderationNotes })
  const remove = useMutation({ mutationFn: api.moderateDeleteNote, onSuccess: refresh, onError: (e) => toast.error(errorMessage(e, t)) })
  if (list.isPending) return <Skeleton className="h-24 rounded-xl" />
  if (!list.data?.length) return <EmptyState mood="sleepy" title={t('moderation.emptyNotes')} />
  return (
    <List>
      {list.data.map((item) => (
        <Row key={item.id} user={item.user} anime={item.anime} createdAt={item.createdAt} actions={<DeleteButton label={t('notes.delete')} pending={remove.isPending && remove.variables === item.id} onClick={() => remove.mutate(item.id)} />}>
          <span className="line-clamp-4">{item.text}</span>
        </Row>
      ))}
    </List>
  )
}

function Profiles() {
  const { t } = useTranslation()
  const refresh = useRefresh('profiles')
  const list = useQuery({ queryKey: ['admin', 'moderation', 'profiles'], queryFn: api.moderationProfiles })
  const reset = useMutation({
    mutationFn: ({ id, body }: { id: number; body: { avatar?: boolean; bio?: boolean; displayName?: boolean } }) => api.moderateUser(id, body),
    onSuccess: refresh,
    onError: (e) => toast.error(errorMessage(e, t)),
  })
  if (list.isPending) return <Skeleton className="h-24 rounded-xl" />
  if (!list.data?.length) return <EmptyState mood="sleepy" title={t('moderation.emptyProfiles')} />
  return (
    <List>
      {list.data.map((item) => (
        <Row
          key={item.user.id}
          user={item.user}
          createdAt={item.createdAt}
          actions={
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-sm" variant="ghost" aria-label={t('profile.more')} loading={reset.isPending && reset.variables?.id === item.user.id}>
                  <RiMore2Fill />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {item.user.avatarUrl ? <DropdownMenuItem onSelect={() => reset.mutate({ id: item.user.id, body: { avatar: true } })}>{t('profile.moderate.avatar')}</DropdownMenuItem> : null}
                {item.user.displayName ? <DropdownMenuItem onSelect={() => reset.mutate({ id: item.user.id, body: { displayName: true } })}>{t('profile.moderate.displayName')}</DropdownMenuItem> : null}
                {item.bio ? (
                  <DropdownMenuItem onSelect={() => reset.mutate({ id: item.user.id, body: { bio: true } })} className="text-danger data-[highlighted]:bg-danger-soft">
                    {t('profile.moderate.bio')}
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          }
        >
          {item.bio ? <span className="text-muted-foreground">{item.bio}</span> : null}
        </Row>
      ))}
    </List>
  )
}

export function Moderation() {
  const { t } = useTranslation()
  const [view, setView] = useState<View>('comments')
  return (
    <div className="grow-empty flex flex-col gap-4">
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: 'comments', label: t('moderation.comments'), icon: <RiChat3Fill /> },
          { value: 'notes', label: t('moderation.notes'), icon: <RiStickyNoteFill /> },
          { value: 'profiles', label: t('moderation.profiles'), icon: <RiIdCardFill /> },
        ]}
      />
      <p className="text-sm text-muted-foreground">{t(`moderation.${view}Hint`)}</p>
      {view === 'comments' ? <Comments /> : view === 'notes' ? <Notes /> : <Profiles />}
    </div>
  )
}
