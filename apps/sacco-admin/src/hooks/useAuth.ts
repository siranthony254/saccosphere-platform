import { useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, clearTokens, setAccessToken, onTokenRotated, setRefreshToken, onSectorModuleDisabled, onActiveSaccoProblem, onBillingSuspended } from '@saccosphere/api-client'
import type { StaffLoginResult } from '@saccosphere/api-client'
import { toast } from 'react-hot-toast'

import { useLayoutStore } from '../store/useLayoutStore'
import { useAuthStore } from '../store/useAuthStore'
import type { LoginInput, RegisterInput } from '@saccosphere/schemas'

const REFRESH_TOKEN_STORAGE_KEY = 'sacco-admin-refresh-token'

// Store refresh tokens in session-scoped storage to reduce exposure to XSS.
// The secure long-term fix is to move refresh-token handling behind an
// HTTP-only cookie managed by the backend.
export async function saveRefreshToken(token?: string | null) {
  setRefreshToken(token ?? null)
  if (!token) return clearStoredRefreshToken()
  window.sessionStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, token)
}

export async function loadRefreshToken() {
  const token = window.sessionStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)
  setRefreshToken(token)
  return token
}

export async function clearStoredRefreshToken() {
  setRefreshToken(null)
  window.sessionStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY)
}

// ─── Auth Bootstrap ────────────────────────────────────────────────────────────

export function useAuthBootstrap() {
  const setAuth = useAuthStore((state) => state.setAuth)
  const clearAuth = useAuthStore((state) => state.clearAuth)
  const setAuthReady = useAuthStore((state) => state.setAuthReady)
  const queryClient = useQueryClient()

  useEffect(() => {
    let isMounted = true

    const bootstrap = async () => {
      const refreshToken = await loadRefreshToken()
      if (!refreshToken) {
        setAuthReady(true)
        return
      }

      try {
        const { access: newToken } = await api.auth.refresh(refreshToken)

        // /accounts/me/ already resolves sacco_id for a SACCO admin server-side
        // (UserProfileSerializer.get_sacco_id). The /management/roles/ response
        // carries neither a machine role name nor a sacco id, so don't try to
        // re-derive it here — that only clobbered the good value with null.
        const user = await api.member.getProfile()

        if (!isMounted) return
        setAuth({ token: newToken, user })

        // Invalidate all queries to ensure fresh data on page load
        queryClient.invalidateQueries()
      } catch (error) {
        if (!isMounted) return
        // ApiError carries `status` (not axios' response.status). Only an
        // actual auth rejection means the stored refresh token is dead. A
        // network error/timeout (Railway cold start can take 15-25s) must
        // NOT delete it, or a sleeping backend logs every admin out.
        const status = (error as { status?: number })?.status
        clearTokens()
        if (status === 400 || status === 401 || status === 403) await clearStoredRefreshToken()
        clearAuth()
      } finally {
        // Always set authReady to true, even on failure
        if (isMounted) setAuthReady(true)
      }
    }

    const handleLogout = () => {
      queryClient.clear()
      clearTokens()
      clearStoredRefreshToken()
      clearAuth()
    }

    window.addEventListener('saccosphere:logout', handleLogout)
    onTokenRotated(saveRefreshToken)
    bootstrap()

    // A sector-pack endpoint got turned off for this SACCO mid-session (e.g.
    // a superadmin override) — the stale nav link/page is still showing it;
    // refetch capabilities so it disappears, and say why the action failed.
    onSectorModuleDisabled(({ name }) => {
      queryClient.invalidateQueries({ queryKey: ['capabilities'] })
      toast.error(`${name} isn't enabled for your SACCO anymore.`)
    })

    // This app has no SACCO-switcher UI — an admin only ever acts as the one
    // SACCO their role is tied to. If that's no longer valid mid-session
    // (role revoked, membership ended) there's nothing to switch to; the
    // safe, honest response is a clean re-login rather than a confusing
    // half-broken session.
    onActiveSaccoProblem((kind) => {
      toast.error(
        kind === 'invalid'
          ? 'Your access to this SACCO has changed — please sign in again.'
          : 'Please sign in again to continue.'
      )
      clearTokens()
      clearStoredRefreshToken()
      clearAuth()
    })

    // Overdue invoice: the SACCO is read-only. AppShell shows why and links to billing.
    onBillingSuspended(() => useLayoutStore.getState().setBillingSuspended(true))

    return () => {
      isMounted = false
      onBillingSuspended(null)
      window.removeEventListener('saccosphere:logout', handleLogout)
      onSectorModuleDisabled(null)
      onTokenRotated(null)
      onActiveSaccoProblem(null)
    }
  }, [setAuth, clearAuth, setAuthReady, queryClient])
}

// ─── Login Mutation ────────────────────────────────────────────────────────────
//
// Any is_staff/SACCO_ADMIN/SUPER_ADMIN account now goes through mandatory
// TOTP MFA at login (accounts.views._user_requires_staff_mfa) — the normal
// POST /accounts/login/ can come back as real tokens, an "enter your
// authenticator code" challenge, or "you must enrol MFA before you can log
// in at all". staffLogin() surfaces all three; the Login screen drives the
// enroll/verify steps and calls useCompleteStaffLogin() once real tokens
// land, from whichever of the three paths got there.

export function useLogin() {
  return useMutation({
    mutationFn: (data: LoginInput) => api.auth.staffLogin(data),
  })
}

export function useMfaEnroll() {
  return useMutation({
    mutationFn: (enrollmentToken: string) => api.auth.mfaEnroll(enrollmentToken),
  })
}

export function useMfaConfirm() {
  return useMutation({
    mutationFn: ({ enrollmentToken, code }: { enrollmentToken: string; code: string }) =>
      api.auth.mfaConfirm(enrollmentToken, code),
  })
}

export function useMfaLoginVerify() {
  return useMutation({
    mutationFn: ({ challengeToken, code }: { challengeToken: string; code: string }) =>
      api.auth.mfaLoginVerify(challengeToken, code),
  })
}

// Finishes a login once real tokens exist, regardless of which path
// produced them (no MFA needed, a login-verify, or a fresh enrollment).
export function useCompleteStaffLogin() {
  const queryClient = useQueryClient()
  const setAuth = useAuthStore((state) => state.setAuth)

  return async (result: StaffLoginResult & { kind: 'tokens' }) => {
    await saveRefreshToken(result.refresh)
    setAuth({ token: result.access, user: result.user })
    queryClient.clear()
  }
}

// ─── Logout ───────────────────────────────────────────────────────────────────

export function useLogout() {
  const clearAuth = useAuthStore((state) => state.clearAuth)
  const queryClient = useQueryClient()

  return async () => {
    try {
      // The backend only revokes the session when given the refresh token.
      await api.auth.logout(await loadRefreshToken())
    } catch {
      // Still clear local state when the logout request is no longer available.
    }
    clearTokens()
    await clearStoredRefreshToken()

    clearAuth()
    queryClient.clear()
  }
}

// ─── Register (optional — sacco-admins are typically set up by super admin) ───

export function useRegister() {
  const queryClient = useQueryClient()
  const setAuth = useAuthStore((state) => state.setAuth)

  return useMutation({
    mutationFn: async (data: RegisterInput) => {
      const tokens = await api.auth.register(data)
      setAccessToken(tokens.access)
      await saveRefreshToken(tokens.refresh)
      setAuth({ token: tokens.access, user: tokens.user })
      return tokens

    },
    onSuccess: () => {
      queryClient.clear()
    },
  })
}
