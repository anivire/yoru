import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge, Button, Card, Field, Input, LogoMark, Mascot } from '@yoru/ui'
import { type FormEvent, type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { Footer } from '../components/footer'
import { api } from '../lib/api'
import { errorMessage, keys, useMe } from '../lib/queries'
import { writeStorage } from '../lib/storage'
import { useDocumentTitle } from '../lib/title'

export function AuthLayout({ tagline, title, subtitle, children }: { tagline?: ReactNode; title?: ReactNode; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-5 flex flex-col items-center gap-1 text-center">
          <LogoMark size={72} />
          {tagline ? <p className="mt-1 text-[0.9375rem] text-muted-foreground">{tagline}</p> : null}
        </div>
        <Card className="p-6">
          {title ? (
            <div className="mb-5">
              <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
              {subtitle ? <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p> : null}
            </div>
          ) : null}
          {children}
        </Card>
        <Footer scope="public" compact className="pb-0 pt-5 text-[0.8125rem]" />
      </div>
    </div>
  )
}

export function LoginPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('auth.login'))
  const { data: me } = useMe()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const login = useMutation({
    mutationFn: () => api.login(username, password),
    onSuccess: (user) => {
      client.setQueryData(keys.me, user)
      navigate(params.get('next') || '/', { replace: true })
    },
  })
  if (me) return <Navigate to="/" replace />
  const submit = (e: FormEvent) => {
    e.preventDefault()
    login.mutate()
  }
  return (
    <AuthLayout>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label={t('auth.username')} htmlFor="username">
          <Input id="username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus required />
        </Field>
        <Field label={t('auth.password')} htmlFor="password" error={login.error ? errorMessage(login.error, t) : undefined}>
          <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <Button type="submit" variant="accent" loading={login.isPending} className="mt-1">
          {t('auth.login')}
        </Button>
      </form>
    </AuthLayout>
  )
}

export function InviteForm({ code, role }: { code: string; role: string | null }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const mismatch = confirm.length > 0 && confirm !== password
  const register = useMutation({
    mutationFn: () => api.register(code, username, password, i18n.language === 'en' ? 'en' : 'ru'),
    onSuccess: (user) => {
      writeStorage(`yoru:welcome:${user.id}`, '1')
      client.setQueryData(keys.me, user)
      navigate('/welcome', { replace: true })
    },
  })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (password !== confirm) return
        register.mutate()
      }}
      className="flex flex-col gap-4"
    >
      {role === 'admin' ? (
        <Badge variant="accent" className="self-start">
          {t('auth.inviteAdmin')}
        </Badge>
      ) : null}
      <Field label={t('auth.username')} hint={t('auth.usernameHint')} htmlFor="username">
        <Input
          id="username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          pattern="[a-zA-Z0-9_.\-]{3,32}"
          autoFocus
          required
        />
      </Field>
      <Field label={t('auth.password')} hint={t('auth.passwordHint')} htmlFor="password" error={register.error ? errorMessage(register.error, t) : undefined}>
        <Input id="password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
      </Field>
      <Field label={t('auth.passwordConfirm')} htmlFor="password-confirm" error={mismatch ? t('auth.passwordMismatch') : undefined}>
        <Input id="password-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={mismatch || undefined} required />
      </Field>
      <Button type="submit" variant="accent" loading={register.isPending} disabled={mismatch} className="mt-1">
        {t('auth.register')}
      </Button>
    </form>
  )
}

export function InvitePageInner() {
  const { t } = useTranslation()
  useDocumentTitle(t('auth.inviteTitle'))
  const { code = '' } = useParams()
  const invite = useQuery({ queryKey: ['invite', code], queryFn: () => api.invite(code) })
  return (
    <AuthLayout title={t('auth.inviteTitle')} subtitle={t('auth.inviteSubtitle')}>
      {invite.data?.inviter ? (
        <div className="-mt-2 mb-5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {t('auth.invitedBy')}
          <span className="inline-flex max-w-full items-center gap-2 rounded-lg bg-field px-2.5 py-1">
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent text-[0.625rem] font-semibold uppercase text-accent-foreground">{(invite.data.inviter.displayName || invite.data.inviter.username).slice(0, 1)}</span>
            {invite.data.inviter.displayName ? <span className="truncate font-medium text-foreground">{invite.data.inviter.displayName}</span> : null}
            <span className={invite.data.inviter.displayName ? 'truncate text-muted-foreground' : 'truncate font-medium text-foreground'}>@{invite.data.inviter.username}</span>
          </span>
        </div>
      ) : null}
      {invite.isPending ? (
        <div className="h-40" />
      ) : invite.data?.valid ? (
        <InviteForm code={code} role={invite.data.role} />
      ) : (
        <div className="flex flex-col items-center gap-3 py-4 text-center text-sm text-muted-foreground">
          <Mascot mood="error" size={44} />
          {t('auth.inviteInvalid')}
        </div>
      )}
    </AuthLayout>
  )
}
