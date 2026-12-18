import { useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, clearTokens, onTokenRotated, setRefreshToken, onSectorModuleDisabled, onActiveSaccoProblem } from '@saccosphere/api-client'
import type { StaffLoginResult } from '@saccosphere/api-client'
import { toast } from 'react-hot-toast'
import { useAuthStore } from '../store/useAuthStore'
import type { LoginInput } from '@saccosphere/schemas'

const REFRESH_TOKEN_STORAGE_KEY = 'super-admin-refresh-token'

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

        // Fetch user profile
        const user = await api.member.getProfile()

        if (!isMounted) return
        setAuth({ token: newToken, user })
        
        // Invalidate all queries to ensure fresh data on page load
        queryClient.invalidateQueries()
      } catch (error) {
        if (!isMounted) return
        // Only an actual auth rejection means the stored refresh token is
        // dead. A network error/timeout (Railway cold start can take
        // 15-25s) must NOT delete it, or a sleeping backend logs the admin out.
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

    // Platform staff act across many SACCOs, usually by naming one
    // explicitly per action — these two are rarer here than in the SACCO
    // admin app, and don't mean this account's own access is broken, so
    // just surface what happened rather than forcing a re-login.
    onSectorModuleDisabled(({ name }) => {
      toast.error(`${name} isn't enabled for that SACCO.`)
    })
    onActiveSaccoProblem((kind) => {
      toast.error(
        kind === 'invalid'
          ? 'That SACCO is no longer valid for this action — pick another one.'
          : 'This action needs a SACCO specified first.'
      )
    })

    return () => {
      isMounted = false
      window.removeEventListener('saccosphere:logout', handleLogout)
      onSectorModuleDisabled(null)
      onTokenRotated(null)
      onActiveSaccoProblem(null)
    }
  }, [setAuth, clearAuth, setAuthReady, queryClient])
}

// ─── Login Mutation ────────────────────────────────────────────────────────────
//
// Any is_staff/SUPER_ADMIN account now goes through mandatory TOTP MFA at
// login (accounts.views._user_requires_staff_mfa) — POST /accounts/login/
// can come back as real tokens, an "enter your authenticator code"
// challenge, or "you must enrol MFA before you can log in at all".
// staffLogin() surfaces all three; the Login screen drives enroll/verify
// and calls useCompleteStaffLogin() once real tokens land.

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
      // Ignore 401 errors; the token may already be expired.
    }
    clearTokens()
    await clearStoredRefreshToken()
    clearAuth()
    queryClient.clear()
  }
}
