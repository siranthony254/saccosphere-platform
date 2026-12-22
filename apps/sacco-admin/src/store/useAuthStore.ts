import { setBranchId } from '@saccosphere/api-client'
import { create } from 'zustand'
import type { User } from '@saccosphere/schemas'
import { setAccessToken, setSaccoId, clearTokens } from '@saccosphere/api-client'

interface AuthState {
  accessToken: string | null
  user: User | null
  saccoId: string | null
  authReady: boolean
  selectContext: (id: string, explicit: boolean) => void
  setAuth: (p: { token: string; user: User }) => void
  clearAuth: () => void
  setAuthReady: (r: boolean) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null, user: null, saccoId: null, authReady: false,
  setAuth: ({ token, user }) => {
    const saccoId = user.sacco_id ?? null
    setAccessToken(token)
    setBranchId(null)
    setSaccoId(null)
    set({ accessToken: token, user, saccoId, authReady: true })
  },
  selectContext: (id, explicit) => {
    setBranchId(null)
    setSaccoId(explicit ? id : null)
    set(state => ({
      saccoId: id,
      user: state.user ? { ...state.user, sacco_id: id, sacco_slug: state.user.sacco_id === id ? state.user.sacco_slug : null } : null,
    }))
  },
  clearAuth: () => {
    clearTokens()
    set({ accessToken: null, user: null, saccoId: null, authReady: true })
  },
  setAuthReady: (authReady) => set({ authReady }),
}))
