import { desc, eq, sql } from 'drizzle-orm'
import { type Context, Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { bodyLimit } from 'hono/body-limit'
import { IMPORT_PROVIDERS, type ImportProvider, type ImportProgress, type ImportSource, type ImportStatus } from '@yoru/shared'
import { z } from 'zod'
import { db } from '../db/client'
import { imports, watchProgress } from '../db/schema'
import { env, secureCookies } from '../env'
import { type AppEnv, requireAuth } from '../lib/auth'
import { badRequest } from '../lib/http'
import { parseBody } from '../lib/validate'
import { animegoProfile, checkAnimegoProfile, fetchAnimegoList } from '../services/animego'
import { applyImport, consumeState, createAuthorizeUrl, fetchProviderList, type ImportItem, providerEnabled } from '../services/importers'
import { parseSeanimeExport } from '../services/seanime'
import { parseYoruExport } from '../services/yoru-import'

const MAX_FILE_BYTES = 64 * 1024 * 1024
const fileLimit = bodyLimit({ maxSize: MAX_FILE_BYTES + 64 * 1024, onError: () => badRequest('SEANIME_TOO_LARGE') })

function providerParam(value: string): ImportProvider {
  if (!IMPORT_PROVIDERS.includes(value as ImportProvider)) badRequest('Unknown provider')
  return value as ImportProvider
}

interface ImportJob {
  provider: ImportSource
  failed: boolean
  cancelled: boolean
  progress: ImportProgress | null
}

const running = new Map<number, ImportJob>()

function startImport(userId: number, provider: ImportSource, load: (onProgress: (progress: ImportProgress) => void) => Promise<ImportItem[]>) {
  if (running.get(userId)?.failed === false) return
  const job: ImportJob = { provider, failed: false, cancelled: false, progress: null }
  running.set(userId, job)
  load((progress) => {
    if (job.cancelled) throw new Error('cancelled')
    job.progress = progress
  })
    .then((items) => {
      if (job.cancelled) return
      applyImport(userId, provider, items)
      running.delete(userId)
    })
    .catch((error: Error) => {
      if (job.cancelled) return
      console.warn(`[import:${provider}]`, error.message)
      job.failed = true
      job.progress = null
    })
}

const animegoSchema = z.object({ profile: z.string().min(1).max(300) })

const BACK_COOKIE = 'yoru_import_back'

function backTo(c: Context, params: Record<string, string>) {
  const welcome = getCookie(c, BACK_COOKIE) === 'welcome'
  deleteCookie(c, BACK_COOKIE, { path: '/api/import' })
  return welcome ? `${env.appUrl}/welcome?${new URLSearchParams({ step: 'import', ...params })}` : `${env.appUrl}/settings/import?${new URLSearchParams(params)}`
}

export const importRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get('/status', (c) => {
    const userId = c.get('user').id
    const last = db.select().from(imports).where(eq(imports.userId, userId)).orderBy(desc(imports.createdAt)).get()
    const job = running.get(userId)
    if (job?.failed) running.delete(userId)
    const body: ImportStatus = {
      running: job && !job.failed ? job.provider : null,
      progress: job && !job.failed ? job.progress : null,
      failed: job?.failed ? job.provider : null,
      providers: Object.fromEntries(IMPORT_PROVIDERS.map((p) => [p, providerEnabled(p)])) as ImportStatus['providers'],
      last: last
        ? {
            provider: last.provider as ImportSource,
            imported: last.imported,
            updated: last.updated,
            skipped: last.skipped,
            createdAt: last.createdAt,
          }
        : null,
    }
    return c.json(body)
  })
  .post('/seanime', fileLimit, async (c) => {
    const body = await c.req.parseBody()
    const file = body.file
    if (!(file instanceof File)) badRequest('SEANIME_NO_FILE')
    if (file.size > MAX_FILE_BYTES) badRequest('SEANIME_TOO_LARGE')
    const items = parseSeanimeExport(Buffer.from(await file.arrayBuffer()))
    return c.json(applyImport(c.get('user').id, 'seanime', items))
  })
  .post('/yoru', fileLimit, async (c) => {
    const body = await c.req.parseBody()
    const file = body.file
    if (!(file instanceof File)) badRequest('YORU_INVALID')
    if (file.size > MAX_FILE_BYTES) badRequest('SEANIME_TOO_LARGE')
    const { items, progress } = parseYoruExport(Buffer.from(await file.arrayBuffer()))
    const userId = c.get('user').id
    const result = applyImport(userId, 'yoru', items)
    db.transaction((tx) => {
      for (const p of progress) {
        tx.insert(watchProgress)
          .values({ userId, ...p })
          .onConflictDoUpdate({
            target: [watchProgress.userId, watchProgress.malId, watchProgress.episode],
            set: { position: p.position, duration: p.duration, updatedAt: p.updatedAt },
            setWhere: sql`${watchProgress.updatedAt} < ${p.updatedAt}`,
          })
          .run()
      }
    })
    return c.json(result)
  })
  .delete('/running', (c) => {
    const userId = c.get('user').id
    const job = running.get(userId)
    if (job && !job.failed) {
      job.cancelled = true
      running.delete(userId)
    }
    return c.json({ ok: true })
  })
  .post('/animego', async (c) => {
    const user = animegoProfile((await parseBody(c, animegoSchema)).profile)
    await checkAnimegoProfile(user)
    startImport(c.get('user').id, 'animego', (onProgress) => fetchAnimegoList(user, onProgress))
    return c.json({ ok: true })
  })
  .get('/:provider/start', (c) => {
    const provider = providerParam(c.req.param('provider'))
    if (!providerEnabled(provider)) badRequest('PROVIDER_NOT_CONFIGURED')
    if (c.req.query('back') === 'welcome') setCookie(c, BACK_COOKIE, 'welcome', { httpOnly: true, sameSite: 'Lax', secure: secureCookies, path: '/api/import', maxAge: 1800 })
    else deleteCookie(c, BACK_COOKIE, { path: '/api/import' })
    return c.redirect(createAuthorizeUrl(c.get('user').id, provider))
  })
  .get('/:provider/callback', async (c) => {
    const provider = providerParam(c.req.param('provider'))
    const code = c.req.query('code')
    const state = c.req.query('state') ?? ''
    if (!code) return c.redirect(backTo(c, { provider, error: c.req.query('error') ?? 'denied' }))
    const saved = consumeState(provider, state)
    if (!saved || saved.userId !== c.get('user').id) return c.redirect(backTo(c, { provider, error: 'state' }))
    startImport(saved.userId, provider, () => fetchProviderList(provider, code, saved.codeVerifier))
    return c.redirect(backTo(c, { provider, started: '1' }))
  })
