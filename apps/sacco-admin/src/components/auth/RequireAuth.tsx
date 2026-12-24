import { api } from '@saccosphere/api-client'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, Navigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'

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

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return <AdminContext key={user.id}>{children}</AdminContext>
}

// The profile can say MEMBER for a custom role. Confirm the server's admin list
// and the effective grants before mounting any SACCO screen.
function AdminContext({ children }: { children: ReactNode }) {
  const { selectContext, clearAuth } = useAuthStore()
  const cache = useQueryClient()
  const [choice, choose] = useState('')
  const [ready, setReady] = useState(false)
  const list = useQuery({
    queryKey: ['admin-saccos'], queryFn: api.saccoAdmin.adminSaccos, retry: false, staleTime: Infinity,
  })
  const options = list.data ?? []
  const selected = options.length === 1 ? options[0].id : options.find(row => row.id === choice)?.id
  const check = useQuery({
    queryKey: ['admin-context', selected],
    queryFn: () => api.saccoAdmin.verifyContext(selected),
    retry: false, gcTime: 0, enabled: !ready && !!selected,
  })
  useEffect(() => {
    if (!check.data || check.data.sacco_id !== selected || ready) return
    selectContext(check.data.sacco_id, true)
    setReady(true)
  }, [selected, check.data, ready, selectContext])

  if (ready) return <>{children}</>
  if (list.isLoading || check.isFetching) return <p className="p-8">Verifying SACCO access…</p>
  return (
    <main className="mx-auto max-w-lg p-8 space-y-4">
      <h1 className="text-xl font-semibold">Choose your SACCO</h1>
      {list.isSuccess && !options.length && <p role="alert">No SACCO administration access is assigned to this account.</p>}
      {options.map(row => <button key={row.id} className="block rounded bg-mint-700 px-4 py-2 text-white"
        onClick={() => row.id === selected ? void check.refetch() : choose(row.id)}>{row.name}</button>)}
      {(check.error || list.error) && <p role="alert">{(check.error ?? list.error)?.message}</p>}
      <div className="flex gap-3">
        {list.isError && <button className="rounded bg-mint-700 px-4 py-2 text-white"
          onClick={() => void list.refetch()}>Retry</button>}
        <button className="rounded border border-surface-4 px-4 py-2" onClick={async () => {
          await api.auth.logout(sessionStorage.getItem('sacco-admin-refresh-token')).catch(() => undefined)
          sessionStorage.removeItem('sacco-admin-refresh-token')
          cache.clear()
          clearAuth()
        }}>Sign out</button>
      </div>
    </main>
  )
}
