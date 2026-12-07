import { Navigate } from 'react-router'
import { useMe } from '../lib/queries'
import { readStorage } from '../lib/storage'
import { InvitePageInner } from './login'

export function InvitePage() {
  const { data: me } = useMe()
  if (me) return <Navigate to={readStorage(`yoru:welcome:${me.id}`) ? '/welcome' : '/'} replace />
  return <InvitePageInner />
}
