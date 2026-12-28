import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type AnimeCharacter, type AnimeSummary, FAVORITE_FILTER, type FavoriteItem, PROFILE_FAVORITES_MAX, type ProfileSettings, type ProfileUpdate, type UserProfile } from '@yoru/shared'
import { Button, Dialog, DialogContent, DialogTrigger, Image, Input, Segmented, Skeleton, Tooltip, cn, toast } from '@yoru/ui'
import { RiAddFill, RiArrowLeftSLine, RiCheckFill, RiCloseFill, RiEdit2Fill, RiHeart3Fill, RiHeart3Line, RiSearchFill } from '@remixicon/react'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimeTitle, animePath } from '../lib/anime-title'
import { api } from '../lib/api'
import { errorMessage, keys, optimistic } from '../lib/queries'
import { useDebounced } from '../lib/use-debounced'
import { AnimeCard } from './anime-cards'
import { TLink } from './transition-link'

const SUGGESTIONS = 48
const SAVE_KEY = ['my-profile', 'favorites']
const CARDS = 'grid grid-cols-3 gap-x-3 gap-y-4 @2xl:grid-cols-6 @4xl:gap-x-4'
const PICKER = 'grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-x-3 gap-y-4'

type FavoriteCharacter = Extract<FavoriteItem, { kind: 'character' }>

function favoriteKey(item: FavoriteItem) {
  return item.kind === 'anime' ? `anime:${item.anime.malId}` : `character:${item.id}`
}

function useFavorites() {
  const { t } = useTranslation()
  const client = useQueryClient()
  const settings = useQuery({ queryKey: ['my-profile'], queryFn: api.myProfile })
  const save = useMutation({
    mutationKey: SAVE_KEY,
    scope: { id: 'my-profile' },
    meta: optimistic,
    mutationFn: (body: ProfileUpdate) => api.updateProfile(body),
    onError: (e) => toast.error(errorMessage(e, t)),
    onSettled: () => {
      if (client.isMutating({ mutationKey: SAVE_KEY }) > 1) return
      void client.invalidateQueries({ queryKey: ['my-profile'] })
      void client.invalidateQueries({ queryKey: ['profile'] })
    },
  })
  const toggle = (item: FavoriteItem) => {
    const current = client.getQueryData<ProfileSettings>(['my-profile'])?.favorites
    if (!current) return
    const key = favoriteKey(item)
    const picked = current.some((other) => favoriteKey(other) === key)
    if (!picked && current.length >= PROFILE_FAVORITES_MAX) {
      toast.error(t('profile.favorites.full', { count: PROFILE_FAVORITES_MAX }))
      return
    }
    const favorites = picked ? current.filter((other) => favoriteKey(other) !== key) : [...current, item]
    void client.cancelQueries({ queryKey: ['my-profile'], exact: true })
    client.setQueryData<ProfileSettings>(['my-profile'], (prev) => (prev ? { ...prev, favorites } : prev))
    save.mutate({ favorites: favorites.map((other) => (other.kind === 'anime' ? other.anime.malId : { id: other.id, malId: other.anime.malId })) })
  }
  return { favorites: settings.data?.favorites, toggle }
}

function toFavorite(character: AnimeCharacter, anime: AnimeSummary): FavoriteCharacter {
  return { kind: 'character', id: character.id, name: character.name, imageUrl: character.imageUrl, anime }
}

export function CharacterHeart({ character, anime }: { character: AnimeCharacter; anime: AnimeSummary }) {
  const { t } = useTranslation()
  const { favorites, toggle } = useFavorites()
  if (!favorites) return null
  const item = toFavorite(character, anime)
  const active = favorites.some((other) => favoriteKey(other) === favoriteKey(item))
  const label = active ? t('profile.favorites.unmarkCharacter') : t('profile.favorites.markCharacter')
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-pressed={active}
        aria-label={label}
        onClick={() => toggle(item)}
        className={cn(
          'absolute left-2 top-2 grid size-8 cursor-pointer place-items-center rounded-full bg-black/60 text-white transition-opacity hover:bg-black/75 focus-visible:opacity-100 pointer-coarse:opacity-100 [&_svg]:size-4',
          active ? 'text-danger' : 'opacity-0 group-hover/character:opacity-100',
        )}
      >
        {active ? <RiHeart3Fill /> : <RiHeart3Line />}
      </button>
    </Tooltip>
  )
}

function Slots({ items, onRemove }: { items: FavoriteItem[]; onRemove: (item: FavoriteItem) => void }) {
  const { t } = useTranslation()
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
      {Array.from({ length: PROFILE_FAVORITES_MAX }, (_, i) => {
        const item = items[i]
        if (!item) return <div key={`empty-${i}`} className="aspect-[2/3] rounded-xl border-2 border-dashed border-border" />
        const image = item.kind === 'anime' ? item.anime.imageUrl : item.imageUrl
        return (
          <Tooltip key={favoriteKey(item)} content={item.kind === 'anime' ? <AnimeTitle anime={item.anime} /> : item.name}>
            <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-muted">
              {image ? <Image src={image} alt="" className="size-full object-cover" /> : null}
              <button
                type="button"
                aria-label={t('profile.favorites.remove')}
                onClick={() => onRemove(item)}
                className="absolute right-1.5 top-1.5 grid size-6 cursor-pointer place-items-center rounded-full bg-black/60 text-white hover:bg-black/75 [&_svg]:size-4"
              >
                <RiCloseFill />
              </button>
            </div>
          </Tooltip>
        )
      })}
    </div>
  )
}

function PickerTile({ imageUrl, label, picked, onClick }: { imageUrl: string | null; label: ReactNode; picked?: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={picked} onClick={onClick} className="group flex cursor-pointer flex-col gap-1.5 text-left">
      <span className={cn('relative block aspect-[2/3] w-full overflow-hidden rounded-xl bg-muted', picked && 'ring-2 ring-accent ring-offset-2 ring-offset-popover')}>
        {imageUrl ? <Image src={imageUrl} alt="" loading="lazy" className="size-full object-cover transition-[filter] duration-200 group-hover:brightness-110" /> : null}
        {picked === undefined ? null : (
          <span className={cn('absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full transition-opacity [&_svg]:size-4', picked ? 'bg-accent text-accent-foreground' : 'bg-black/60 text-white opacity-0 group-hover:opacity-100')}>
            {picked ? <RiCheckFill /> : <RiAddFill />}
          </span>
        )}
      </span>
      <span className="line-clamp-2 text-xs font-medium leading-snug">{label}</span>
    </button>
  )
}

function PickerSkeleton() {
  return (
    <div className={PICKER}>
      {Array.from({ length: 12 }, (_, i) => (
        <Skeleton key={i} className="aspect-[2/3] rounded-xl" />
      ))}
    </div>
  )
}

function TitlePicker({ wholeList, picked, onPick }: { wholeList?: boolean; picked?: number[]; onPick: (anime: AnimeSummary) => void }) {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const query = useDebounced(q.trim(), 250)
  const status = wholeList && query ? undefined : FAVORITE_FILTER
  const options = useQuery({
    queryKey: ['list', 'favorites-picker', status, query],
    queryFn: () => api.list({ status, q: query || undefined, sort: 'score', limit: SUGGESTIONS }),
    placeholderData: keepPreviousData,
  })
  return (
    <div className="flex flex-col gap-3">
      <div className="sticky top-0 z-10 -mx-6 bg-popover px-6 py-2">
        <div className="relative">
          <RiSearchFill className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={wholeList ? t('profile.favorites.searchList') : t('profile.favorites.searchTitles')} className="h-9 rounded-lg pl-9 text-sm" />
        </div>
      </div>
      {options.isPending ? (
        <PickerSkeleton />
      ) : options.data?.items.length ? (
        <div className={PICKER}>
          {options.data.items.map((entry) => (
            <PickerTile key={entry.malId} imageUrl={entry.anime.imageUrl} label={<AnimeTitle anime={entry.anime} />} picked={picked?.includes(entry.malId)} onClick={() => onPick(entry.anime)} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{wholeList ? t('profile.favorites.nothingList') : t('profile.favorites.nothingTitles')}</p>
      )}
    </div>
  )
}

function CharacterPicker({ anime, picked, onPick, onBack }: { anime: AnimeSummary; picked: number[]; onPick: (item: FavoriteItem) => void; onBack: () => void }) {
  const { t } = useTranslation()
  const extras = useQuery({ queryKey: keys.extras(anime.malId), queryFn: () => api.extras(anime.malId), staleTime: 60 * 60_000 })
  return (
    <div className="flex flex-col gap-3">
      <div className="sticky top-0 z-10 -mx-6 flex items-center gap-2 bg-popover px-6 py-2">
        <Button variant="ghost" size="icon-sm" aria-label={t('common.back')} onClick={onBack}>
          <RiArrowLeftSLine />
        </Button>
        <span className="min-w-0 truncate text-sm font-semibold">
          <AnimeTitle anime={anime} />
        </span>
      </div>
      {extras.isPending ? (
        <PickerSkeleton />
      ) : extras.isError ? (
        <p className="text-sm text-muted-foreground">{errorMessage(extras.error, t)}</p>
      ) : extras.data.characters.length ? (
        <div className={PICKER}>
          {extras.data.characters.map((c) => (
            <PickerTile key={c.id} imageUrl={c.imageUrl} label={c.name} picked={picked.includes(c.id)} onClick={() => onPick(toFavorite(c, anime))} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t('profile.favorites.nothingCharacters')}</p>
      )}
    </div>
  )
}

function Editor() {
  const { t } = useTranslation()
  const { favorites, toggle } = useFavorites()
  const [tab, setTab] = useState<FavoriteItem['kind']>('anime')
  const [source, setSource] = useState<AnimeSummary | null>(null)
  if (!favorites) return <Skeleton className="h-96 rounded-xl" />
  return (
    <>
      <Slots items={favorites} onRemove={toggle} />
      <div className="flex flex-col gap-1">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'anime', label: t('profile.favorites.anime') },
            { value: 'character', label: t('profile.favorites.characters') },
          ]}
        />
        {tab === 'anime' ? (
          <TitlePicker key="anime" picked={favorites.flatMap((item) => (item.kind === 'anime' ? [item.anime.malId] : []))} onPick={(anime) => toggle({ kind: 'anime', anime })} />
        ) : source ? (
          <CharacterPicker anime={source} picked={favorites.flatMap((item) => (item.kind === 'character' ? [item.id] : []))} onPick={toggle} onBack={() => setSource(null)} />
        ) : (
          <TitlePicker key="character" wholeList onPick={setSource} />
        )}
      </div>
    </>
  )
}

function EditorDialog() {
  const { t } = useTranslation()
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost" className="-mr-2.5">
          <RiEdit2Fill />
          {t('profile.favorites.edit')}
        </Button>
      </DialogTrigger>
      <DialogContent title={t('profile.favorites.title')} description={t('profile.favorites.hint', { count: PROFILE_FAVORITES_MAX })} className="w-[min(92vw,44rem)]">
        <div className="flex flex-col gap-5 px-6 pb-6 pt-2">
          <Editor />
        </div>
      </DialogContent>
    </Dialog>
  )
}

function CharacterTile({ character }: { character: FavoriteCharacter }) {
  return (
    <TLink to={animePath(character.anime.malId, character.anime.title)} className="group flex min-w-0 flex-col gap-2">
      <div className="aspect-[2/3] overflow-hidden rounded-xl bg-muted">
        {character.imageUrl ? <Image src={character.imageUrl} alt="" loading="lazy" fallback className="size-full object-cover transition-[filter] duration-200 group-hover:brightness-110" /> : null}
      </div>
      <div className="min-w-0">
        <div className="line-clamp-2 text-sm font-medium leading-snug transition-colors group-hover:text-accent">{character.name}</div>
        <div className="mt-0.5 truncate text-xs text-muted-foreground">
          <AnimeTitle anime={character.anime} />
        </div>
      </div>
    </TLink>
  )
}

export function FavoriteSection({ profile, self }: { profile: UserProfile; self: boolean }) {
  const { t } = useTranslation()
  return (
    <section className="@container">
      <div className="mb-3 flex h-8 items-center justify-between gap-3">
        <h3 className="truncate text-sm font-semibold">{t('profile.favorites.title')}</h3>
        {self ? <EditorDialog /> : null}
      </div>
      {profile.favorites.length ? (
        <div className={CARDS}>
          {profile.favorites.map((item) => (item.kind === 'anime' ? <AnimeCard key={favoriteKey(item)} anime={item.anime} /> : <CharacterTile key={favoriteKey(item)} character={item} />))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t('profile.favorites.empty')}</p>
      )}
    </section>
  )
}

export function FavoritesSkeleton() {
  return (
    <section className="@container">
      <Skeleton className="mb-3 h-8 w-56 rounded-md" />
      <div className={CARDS}>
        {Array.from({ length: PROFILE_FAVORITES_MAX }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="aspect-[2/3] rounded-xl" />
            <Skeleton className="h-4 w-4/5 rounded-md" />
          </div>
        ))}
      </div>
    </section>
  )
}
