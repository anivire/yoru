import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type AnimeCharacter, type AnimeSummary, FAVORITE_FILTER, type FavoriteCharacter, PROFILE_FAVORITES_MAX, type ProfileSettings, type ProfileUpdate, type UserProfile } from '@yoru/shared'
import { Button, Dialog, DialogContent, DialogTrigger, Image, Input, Skeleton, Tooltip, cn, toast } from '@yoru/ui'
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
const CARDS = 'grid grid-cols-3 gap-x-3 gap-y-4 @lg:grid-cols-5'
const PICKER = 'grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-x-3 gap-y-4'

type Picked = Pick<ProfileSettings, 'favorites' | 'favoriteCharacters'>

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
  const latest = () => client.getQueryData<ProfileSettings>(['my-profile'])
  const patch = (next: Partial<Picked>) => {
    void client.cancelQueries({ queryKey: ['my-profile'], exact: true })
    client.setQueryData<ProfileSettings>(['my-profile'], (prev) => (prev ? { ...prev, ...next } : prev))
  }
  const full = () => toast.error(t('profile.favorites.full', { count: PROFILE_FAVORITES_MAX }))
  const toggleTitle = (anime: AnimeSummary) => {
    const current = latest()?.favorites
    if (!current) return
    const picked = current.some((a) => a.malId === anime.malId)
    if (!picked && current.length >= PROFILE_FAVORITES_MAX) return full()
    const favorites = picked ? current.filter((a) => a.malId !== anime.malId) : [...current, anime]
    patch({ favorites })
    save.mutate({ favorites: favorites.map((a) => a.malId) })
  }
  const toggleCharacter = (character: FavoriteCharacter) => {
    const current = latest()?.favoriteCharacters
    if (!current) return
    const picked = current.some((c) => c.id === character.id)
    if (!picked && current.length >= PROFILE_FAVORITES_MAX) return full()
    const favoriteCharacters = picked ? current.filter((c) => c.id !== character.id) : [...current, character]
    patch({ favoriteCharacters })
    save.mutate({ favoriteCharacters: favoriteCharacters.map((c) => ({ id: c.id, malId: c.anime.malId })) })
  }
  return { profile: settings.data, toggleTitle, toggleCharacter }
}

function toFavorite(character: AnimeCharacter, anime: AnimeSummary): FavoriteCharacter {
  return { id: character.id, name: character.name, imageUrl: character.imageUrl, anime }
}

export function CharacterHeart({ character, anime }: { character: AnimeCharacter; anime: AnimeSummary }) {
  const { t } = useTranslation()
  const { profile, toggleCharacter } = useFavorites()
  if (!profile) return null
  const active = profile.favoriteCharacters.some((c) => c.id === character.id)
  const label = active ? t('profile.favorites.unmarkCharacter') : t('profile.favorites.markCharacter')
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-pressed={active}
        aria-label={label}
        onClick={() => toggleCharacter(toFavorite(character, anime))}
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

function Slots({ items, onRemove }: { items: { id: number; imageUrl: string | null; label: ReactNode }[]; onRemove: (id: number) => void }) {
  const { t } = useTranslation()
  return (
    <div className="grid grid-cols-5 gap-3">
      {Array.from({ length: PROFILE_FAVORITES_MAX }, (_, i) => {
        const item = items[i]
        if (!item) return <div key={`empty-${i}`} className="aspect-[2/3] rounded-xl border-2 border-dashed border-border" />
        return (
          <Tooltip key={item.id} content={item.label}>
            <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-muted">
              {item.imageUrl ? <Image src={item.imageUrl} alt="" className="size-full object-cover" /> : null}
              <button
                type="button"
                aria-label={t('profile.favorites.remove')}
                onClick={() => onRemove(item.id)}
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
      <div className="sticky top-0 z-10 -mx-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border bg-popover px-6 py-3">
        <span className="text-sm font-semibold">{query ? t('profile.favorites.results') : t('profile.favorites.fromFavorites')}</span>
        <div className="relative w-full sm:w-64">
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

function CharacterPicker({ anime, picked, onPick, onBack }: { anime: AnimeSummary; picked: number[]; onPick: (character: FavoriteCharacter) => void; onBack: () => void }) {
  const { t } = useTranslation()
  const extras = useQuery({ queryKey: keys.extras(anime.malId), queryFn: () => api.extras(anime.malId), staleTime: 60 * 60_000 })
  return (
    <div className="flex flex-col gap-3">
      <div className="sticky top-0 z-10 -mx-6 flex items-center gap-2 border-t border-border bg-popover px-6 py-3">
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

function TitlesEditor() {
  const { profile, toggleTitle } = useFavorites()
  if (!profile) return <Skeleton className="h-96 rounded-xl" />
  const remove = (id: number) => {
    const anime = profile.favorites.find((a) => a.malId === id)
    if (anime) toggleTitle(anime)
  }
  return (
    <>
      <Slots items={profile.favorites.map((a) => ({ id: a.malId, imageUrl: a.imageUrl, label: <AnimeTitle anime={a} /> }))} onRemove={remove} />
      <TitlePicker picked={profile.favorites.map((a) => a.malId)} onPick={toggleTitle} />
    </>
  )
}

function CharactersEditor() {
  const { profile, toggleCharacter } = useFavorites()
  const [anime, setAnime] = useState<AnimeSummary | null>(null)
  if (!profile) return <Skeleton className="h-96 rounded-xl" />
  const remove = (id: number) => {
    const character = profile.favoriteCharacters.find((c) => c.id === id)
    if (character) toggleCharacter(character)
  }
  return (
    <>
      <Slots items={profile.favoriteCharacters.map((c) => ({ id: c.id, imageUrl: c.imageUrl, label: c.name }))} onRemove={remove} />
      {anime ? (
        <CharacterPicker anime={anime} picked={profile.favoriteCharacters.map((c) => c.id)} onPick={toggleCharacter} onBack={() => setAnime(null)} />
      ) : (
        <TitlePicker wholeList onPick={setAnime} />
      )}
    </>
  )
}

function EditorDialog({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost" aria-label={`${t('profile.favorites.edit')}: ${title}`}>
          <RiEdit2Fill />
          {t('profile.favorites.edit')}
        </Button>
      </DialogTrigger>
      <DialogContent title={title} description={description} className="w-[min(92vw,44rem)]">
        <div className="flex flex-col gap-5 px-6 pb-6 pt-2">{children}</div>
      </DialogContent>
    </Dialog>
  )
}

function FavoriteBlock({ title, action, empty, children }: { title: string; action?: ReactNode; empty: string | null; children: ReactNode }) {
  return (
    <section className="@container min-w-0">
      <div className="mb-3 flex h-8 items-center justify-between gap-3">
        <h3 className="truncate text-sm font-semibold">{title}</h3>
        {action}
      </div>
      {empty ? <p className="text-sm text-muted-foreground">{empty}</p> : <div className={CARDS}>{children}</div>}
    </section>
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

export function FavoriteSections({ profile, self }: { profile: UserProfile; self: boolean }) {
  const { t } = useTranslation()
  const { favorites, favoriteCharacters } = profile
  return (
    <div className="@container">
      <div className="grid gap-6 @3xl:grid-cols-2">
        {favorites.length || self ? (
          <FavoriteBlock
            title={t('profile.favorites.titles')}
            empty={favorites.length ? null : t('profile.favorites.noTitles')}
            action={
              self ? (
                <EditorDialog title={t('profile.favorites.titles')} description={t('profile.favorites.titlesHint', { count: PROFILE_FAVORITES_MAX })}>
                  <TitlesEditor />
                </EditorDialog>
              ) : null
            }
          >
            {favorites.map((anime) => (
              <AnimeCard key={anime.malId} anime={anime} />
            ))}
          </FavoriteBlock>
        ) : null}
        {favoriteCharacters.length || self ? (
          <FavoriteBlock
            title={t('profile.favorites.characters')}
            empty={favoriteCharacters.length ? null : t('profile.favorites.noCharacters')}
            action={
              self ? (
                <EditorDialog title={t('profile.favorites.characters')} description={t('profile.favorites.charactersHint', { count: PROFILE_FAVORITES_MAX })}>
                  <CharactersEditor />
                </EditorDialog>
              ) : null
            }
          >
            {favoriteCharacters.map((character) => (
              <CharacterTile key={character.id} character={character} />
            ))}
          </FavoriteBlock>
        ) : null}
      </div>
    </div>
  )
}

export function FavoritesSkeleton() {
  return (
    <div className="@container">
      <div className="grid gap-6 @3xl:grid-cols-2">
        {[0, 1].map((block) => (
          <section key={block} className="@container min-w-0">
            <Skeleton className="mb-3 h-8 w-36 rounded-md" />
            <div className={CARDS}>
              {Array.from({ length: PROFILE_FAVORITES_MAX }, (_, i) => (
                <div key={i} className="flex flex-col gap-2">
                  <Skeleton className="aspect-[2/3] rounded-xl" />
                  <Skeleton className="h-4 w-4/5 rounded-md" />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
