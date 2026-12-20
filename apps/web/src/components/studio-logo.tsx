import { useQuery } from '@tanstack/react-query'
import type { Studio } from '@yoru/shared'
import { cn } from '@yoru/ui'
import { useState } from 'react'
import { api } from '../lib/api'

export const studioKey = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

export function useStudios() {
  const query = useQuery({ queryKey: ['studios'], queryFn: api.studios, staleTime: Infinity })
  const list = query.data ?? []
  const byName = new Map(list.map((s) => [studioKey(s.name), s]))
  return { list, find: (name: string) => byName.get(studioKey(name)) }
}

function edgeFill(img: HTMLImageElement): string | null {
  const w = img.naturalWidth
  const h = img.naturalHeight
  if (!w || !h) return null
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  try {
    ctx.drawImage(img, 0, 0)
    const data = ctx.getImageData(0, 0, w, h).data
    const edge: number[][] = []
    const at = (x: number, y: number) => edge.push([...data.subarray((y * w + x) * 4, (y * w + x) * 4 + 4)])
    for (let x = 0; x < w; x++) at(x, 0), at(x, h - 1)
    for (let y = 0; y < h; y++) at(0, y), at(w - 1, y)
    if (edge.some((p) => p[3]! < 250)) return null
    const avg = [0, 1, 2].map((c) => edge.reduce((sum, p) => sum + p[c]!, 0) / edge.length)
    if (Math.min(...avg) > 200) return null
    const close = edge.filter((p) => avg.every((v, c) => Math.abs(p[c]! - v) < 32)).length
    return close / edge.length > 0.9 ? `rgb(${avg.map(Math.round).join(' ')})` : null
  } catch {
    return null
  }
}

export function StudioLogo({ studio, className }: { studio: Pick<Studio, 'name' | 'imageUrl'>; className?: string }) {
  const [broken, setBroken] = useState(false)
  const [fill, setFill] = useState<string | null>(null)
  const initials = studio.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  const logo = studio.imageUrl && !broken
  return (
    <span className={cn('relative grid shrink-0 place-items-center overflow-hidden rounded-md', logo ? 'bg-white' : 'bg-foreground/[0.08] text-muted-foreground', className)} style={logo && fill ? { background: fill } : undefined}>
      {logo ? (
        <img src={studio.imageUrl!} alt="" loading="lazy" onLoad={(e) => setFill(edgeFill(e.currentTarget))} onError={() => setBroken(true)} className={cn('absolute inset-0 size-full object-contain p-[12%]', !fill && 'mix-blend-multiply')} />
      ) : (
        <span className="text-[0.625em] font-bold leading-none">{initials}</span>
      )}
    </span>
  )
}
