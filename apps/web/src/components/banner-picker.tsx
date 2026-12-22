import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FAVORITE_FILTER, type ProfileSettings } from '@yoru/shared'
import { Image, Skeleton, Tooltip, cn, toast } from '@yoru/ui'
import { RiCloseFill } from '@remixicon/react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { useAnimeTitle } from '../lib/anime-title'
import { errorMessage, optimistic } from '../lib/queries'

const TILE = 'relative aspect-[2/3] w-16 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-muted outline-2 outline-offset-2 transition-[outline-color,filter] hover:brightness-110'

export function BannerChoices({ username }: { username: string }) {
  const { t } = useTranslation()
  const title = useAnimeTitle()
  const client = useQueryClient()
  const settings = useQuery({ queryKey: ['my-profile'], queryFn: api.myProfile })
  const favorites = useQuery({
    queryKey: ['profile', username, 'list', 'favorites'],
    queryFn: () => api.profileList(username, { status: FAVORITE_FILTER, limit: 24 }),
  })
  const save = useMutation({
    scope: { id: 'my-profile' },
    meta: optimistic,
    mutationFn: (bannerMalId: number | null) => api.updateProfile({ bannerMalId }),
    onMutate: (bannerMalId) => client.setQueryData<ProfileSettings>(['my-profile'], (prev) => (prev ? { ...prev, bannerMalId } : prev)),
    onSuccess: (data) => client.setQueryData(['my-profile'], data),
    onError: (e) => {
      toast.error(errorMessage(e, t))
      void client.invalidateQueries({ queryKey: ['my-profile'] })
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['profile', username], exact: true }),
  })
  if (favorites.isPending) return <Skeleton className="h-24 rounded-lg" />
  const items = favorites.data?.items ?? []
  if (!items.length) return <p className="text-[0.8125rem] text-muted-foreground">{t('profile.banner.empty')}</p>
  const current = settings.data?.bannerMalId ?? null
  return (
    <div role="radiogroup" aria-label={t('profile.banner.title')} className="flex flex-wrap gap-3 p-1">
      <Tooltip content={t('profile.banner.none')}>
        <button
          type="button"
          role="radio"
          aria-checked={current === null}
          aria-label={t('profile.banner.none')}
          onClick={() => save.mutate(null)}
          className={cn(TILE, 'grid place-items-center text-muted-foreground [&_svg]:size-5', current === null ? 'outline-accent' : 'outline-transparent')}
        >
          <RiCloseFill />
        </button>
      </Tooltip>
      {items.map((entry) => (
        <Tooltip key={entry.malId} content={title(entry.anime)}>
          <button
            type="button"
            role="radio"
            aria-checked={entry.malId === current}
            aria-label={title(entry.anime)}
            onClick={() => save.mutate(entry.malId)}
            className={cn(TILE, entry.malId === current ? 'outline-accent' : 'outline-transparent')}
          >
            {entry.anime.imageUrl ? <Image src={entry.anime.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
          </button>
        </Tooltip>
      ))}
    </div>
  )
}
