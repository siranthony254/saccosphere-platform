import { api } from '@saccosphere/api-client'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, Navigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'

const isSaccoAdmin = (user: ReturnType<typeof useAuthStore.getState>['user']) =>
  user?.role === 'sacco_admin' && user.sacco_id != null

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, authReady } = useAuthStore()
  const location = useLocation()

  if (!authReady) {
    return (
      <div className="flex h-screen items-center justify-center bg-surface-2 text-ink-muted">
        <div className="rounded-xl border border-surface-4 bg-white px-6 py-5 shadow-sm">
          <div className="text-sm font-medium">Loading admin session...</div>
        </div>
      </div>
    )
  }

  if (!user || !isSaccoAdmin(user)) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return <AdminContext key={user.id} primary={user.sacco_id!}>{children}</AdminContext>
}

// Django allows an implicit scope only when the admin has a single SACCO.
// Verify it before any tenant queries mount. The profile alone names the first role.
function AdminContext({ primary, children }: { primary: string; children: ReactNode }) {
  const { selectContext, clearAuth } = useAuthStore()
  const cache = useQueryClient()
  const [input, setInput] = useState(primary)
  const [candidate, setCandidate] = useState<string>()
  const [ready, setReady] = useState(false)
  const check = useQuery({
    queryKey: ['admin-context', candidate],
    queryFn: () => api.saccoAdmin.verifyContext(candidate),
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    enabled: !ready,
  })
  useEffect(() => {
    if (!check.data || ready) return
    selectContext(check.data.sacco_id, !!candidate)
    setReady(true)
  }, [candidate, check.data, ready, selectContext])

  if (ready) return <>{children}</>
  if (!check.isError || check.isFetching) return <p className="p-8">Verifying SACCO access…</p>
  const status = (check.error as { status?: number }).status
  return (
    <main className="mx-auto max-w-lg p-8">
      <h1 className="text-xl font-semibold">Choose your SACCO</h1>
      <p className="my-3">{!candidate && status === 400
        ? 'Confirm your primary SACCO or enter another SACCO ID you administer.'
        : 'Unable to verify access. Check your SACCO ID and connection.'}</p>
      <form onSubmit={event => {
        event.preventDefault()
        if (candidate === input.trim()) void check.refetch()
        else setCandidate(input.trim())
      }}>
        <label>SACCO ID
          <input className="my-2 w-full rounded border p-3" value={input} onChange={e => setInput(e.target.value)} required />
        </label>
        <button className="rounded bg-mint-700 px-4 py-2 text-white" disabled={!input.trim()}>Verify and continue</button>
      </form>
      <button className="mt-5" onClick={async () => {
        // Revoke server-side too; LogoutView needs the refresh token.
        await api.auth.logout(sessionStorage.getItem('sacco-admin-refresh-token')).catch(() => undefined)
        sessionStorage.removeItem('sacco-admin-refresh-token')
        cache.clear()
        clearAuth()
      }}>Sign out</button>
      {!candidate && <button className="ml-6" onClick={() => void check.refetch()}>Retry connection</button>}
    </main>
  )
}
