/**
 * @saccosphere/api-client — core Axios instance
 *
 * Handles:
 * - Access token attachment on every request
 * - 401 → silent refresh → retry (once)
 * - Response envelope unwrapping { success, data, error }
 */

import axios, { AxiosInstance, AxiosRequestConfig } from 'axios'
import { getApiUrl, ErrorCode } from '@saccosphere/config'
import { z, type ZodType } from 'zod'

// ─── IN-MEMORY TOKEN STORE ────────────────────────────────────────────────────

let sessionVersion = 0
let _accessToken: string | null = null
let _refreshToken: string | null = null
let branchId: string | null = null
export function setBranchId(value:string|null) {
  if(value !== branchId) sessionVersion++
  branchId = value
}
export const getBranchId = () => branchId
let _saccoId: string | null = null

export const setAccessToken = (token: string | null): void => {
  if (_accessToken !== token) sessionVersion++
  _accessToken = token
}

export const getAccessToken = (): string | null => _accessToken

export const setRefreshToken = (token: string | null): void => {
  _refreshToken = token
}

export const getRefreshToken = (): string | null => _refreshToken

export const setSaccoId = (saccoId: string | null): void => {
  if (_saccoId !== saccoId) { sessionVersion++; branchId = null }
  _saccoId = saccoId
}

export const getSaccoId = (): string | null => _saccoId

export const clearAccessToken = (): void => {
  setAccessToken(null)
}

export const clearTokens = (): void => {
  sessionVersion++
  _accessToken = null
  _refreshToken = null
  branchId = null
  _saccoId = null
}

// ─── AUTH EVENT LISTENERS ─────────────────────────────────────────────────────
// Cross-platform hooks the host app registers so it can persist a rotated
// refresh token or react to a forced logout. React Native has a `window`
// global but no `window.addEventListener` / `CustomEvent`, so the old
// window-event approach crashed on native — these callbacks work everywhere.

type TokenRotatedListener = (refreshToken: string) => void
type ForcedLogoutListener = (reason: string) => void
type SectorModuleDisabledListener = (info: { code: string; name: string }) => void
type ActiveSaccoProblemListener = (kind: 'invalid' | 'required') => void
type BillingSuspendedListener = () => void

let _tokenRotatedListener: TokenRotatedListener | null = null
let _forcedLogoutListener: ForcedLogoutListener | null = null
let _sectorModuleDisabledListener: SectorModuleDisabledListener | null = null
let _activeSaccoProblemListener: ActiveSaccoProblemListener | null = null
let _billingSuspendedListener: BillingSuspendedListener | null = null

export const onTokenRotated = (cb: TokenRotatedListener | null): void => {
  _tokenRotatedListener = cb
}

export const onForcedLogout = (cb: ForcedLogoutListener | null): void => {
  _forcedLogoutListener = cb
}

// P24: fired for every response carrying error_code SECTOR_MODULE_DISABLED —
// a tenant hit a sector-pack endpoint its SACCO doesn't have enabled (e.g. a
// cached nav link survived a module being turned off mid-session). The host
// app should at minimum refetch capabilities so the stale nav item disappears,
// and ideally tell the user why the action failed instead of a raw 403.
export const onSectorModuleDisabled = (cb: SectorModuleDisabledListener | null): void => {
  _sectorModuleDisabledListener = cb
}

// P24: fired for ACTIVE_SACCO_INVALID (the cached active-SACCO claim names a
// SACCO the caller can no longer act in — membership ended, role revoked) or
// ACTIVE_SACCO_REQUIRED (caller belongs to more than one SACCO and named
// none). Both mean "the client's notion of which SACCO it's acting as is
// wrong" — the host app should drop any cached active-SACCO state and get
// the user to choose again (or re-authenticate if it has no switcher UI).
export const onActiveSaccoProblem = (cb: ActiveSaccoProblemListener | null): void => {
  _activeSaccoProblemListener = cb
}

// Fired for BILLING_SUSPENDED (402): the SACCO being administered has an
// outstanding invoice, so the backend refuses changes but still allows reads.
export const onBillingSuspended = (cb: BillingSuspendedListener | null): void => {
  _billingSuspendedListener = cb
}

const canDispatchWindowEvent = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.dispatchEvent === 'function' &&
  typeof CustomEvent === 'function'

// ─── AXIOS INSTANCE ───────────────────────────────────────────────────────────

const normalizeBaseUrl = (url: string): string => {
  const trimmed = url.replace(/\/+$/, '')
  return trimmed.endsWith('/api/v1') ? trimmed : `${trimmed}/api/v1`
}

export const axiosInstance: AxiosInstance = axios.create({
  baseURL: normalizeBaseUrl(getApiUrl()),
  // The backend is JWT-only (no SessionAuthentication, USE_SESSION_AUTH: False)
  // so no cookies are ever needed. Sending credentials would force the browser
  // into strict CORS (exact-origin + Allow-Credentials) for zero benefit.
  withCredentials: false,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  // 30s — the Railway backend sleeps when idle and a cold start can take
  // 15–25s, which would otherwise surface as "Unable to reach the server".
  timeout: 30_000,
})

// ─── REQUEST INTERCEPTOR ──────────────────────────────────────────────────────

axiosInstance.interceptors.request.use(
  (config) => {
    const request = config as typeof config & { _session?: number }
    if (request._session != null && request._session !== sessionVersion) throw new Error('Session changed.')
    request._session = sessionVersion
    if (_accessToken && config.url !== refreshUrl) {
      config.headers.Authorization = `Bearer ${_accessToken}`
    }
    if (_saccoId && config.url !== refreshUrl && !config.headers.has('X-Sacco-ID')) {
      config.headers.set('X-Sacco-ID', _saccoId)
    }
    if (branchId && config.url !== refreshUrl && !config.url?.startsWith('/accounts/') &&
        (!config.headers.has('X-Sacco-ID') || config.headers.get('X-Sacco-ID') === _saccoId)) {
      config.headers.set('X-Branch-ID', branchId)
    }
    config.headers['X-Request-ID'] = generateRequestId()
    return config
  },

  (error) => Promise.reject(error)
)

// ─── RESPONSE INTERCEPTOR ─────────────────────────────────────────────────────

const refreshUrl = '/accounts/token/refresh/'
const tokenSchema = z.object({ access: z.string().min(1), refresh: z.string().min(1).optional() })
type Tokens = z.infer<typeof tokenSchema>
let refreshing: { version: number; token: string; promise: Promise<Tokens> } | undefined

function forceLogout(reason: string) {
  clearTokens()
  _forcedLogoutListener?.(reason)
  if (canDispatchWindowEvent()) window.dispatchEvent(new CustomEvent('saccosphere:logout', { detail: { reason } }))
}

// A single promise resolves or rejects every waiter. The refresh URL itself
// never enters the 401 handler, including during startup.
export function refreshSession(token = _refreshToken): Promise<Tokens> {
  if (!token) return Promise.reject(new Error('Missing refresh token.'))
  const version = sessionVersion
  if (refreshing?.version === version && refreshing.token === token) return refreshing.promise
  const promise = apiCall<Tokens>('POST', refreshUrl, { refresh: token }, { responseSchema: tokenSchema })
    .then(tokens => {
      if (version !== sessionVersion) throw new Error('Session changed.')
      _accessToken = tokens.access
      setRefreshToken(tokens.refresh ?? token)
      if (tokens.refresh) {
        _tokenRotatedListener?.(tokens.refresh)
        if (canDispatchWindowEvent()) window.dispatchEvent(new CustomEvent('saccosphere:token_rotated', {
          detail: { refreshToken: tokens.refresh },
        }))
      }
      return tokens
    })
    .catch(error => {
      if (version === sessionVersion && _accessToken && [400, 401, 403].includes(error.status))
        forceLogout('token_refresh_failed')
      throw error
    })
    .finally(() => { if (refreshing?.promise === promise) refreshing = undefined })
  refreshing = { version, token, promise }
  return promise
}

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config as AxiosRequestConfig & { _retry?: boolean; _session?: number }

    // P24 cross-cutting error codes — checked first, on every failed request,
    // regardless of HTTP status, so no individual screen has to know to look
    // for these. See onSectorModuleDisabled/onActiveSaccoProblem above.
    const errorCode = error.response?.data?.error_code ?? error.response?.data?.error?.code
    if (errorCode === 'SECTOR_MODULE_DISABLED') {
      const module = error.response?.data?.errors?.module
      _sectorModuleDisabledListener?.({ code: module?.code ?? 'unknown', name: module?.name ?? 'This feature' })
    } else if (errorCode === 'ACTIVE_SACCO_INVALID' || errorCode === 'ACTIVE_SACCO_REQUIRED') {
      _activeSaccoProblemListener?.(errorCode === 'ACTIVE_SACCO_INVALID' ? 'invalid' : 'required')
    } else if (errorCode === 'BILLING_SUSPENDED') {
      _billingSuspendedListener?.()
    }

    if (error.response?.status !== 401 || !original || original.url === refreshUrl ||
        original._retry || original._session !== sessionVersion || !_accessToken) throw error
    if (!_refreshToken) {
      forceLogout('no_refresh_token')
      throw error
    }
    original._retry = true
    // A delayed 401 may refer to the token just replaced by another request.
    if (original.headers?.Authorization === 'Bearer ' + _accessToken) await refreshSession()
    if (original._session !== sessionVersion) throw error
    return axiosInstance(original)
  }
)

// ─── CORE API CALL ────────────────────────────────────────────────────────────

export interface ApiError {
  code: string
  message: string
  /** HTTP status when the failure came from a server response (undefined for network/timeout/parse errors). */
  status?: number
  field?: string
  fields?: Record<string, string[]>
  details?: Record<string, unknown>
  /** Echoed X-Correlation-ID, if the response carried one — safe to show the user as a support reference. */
  correlationId?: string
}

// React Query passes the number of failures before this attempt.
// Only read queries may retry. A 401 is handled separately by the interceptor.
export function retryRead(failureCount: number, error: unknown): boolean {
  if (failureCount !== 0 || !error || typeof error !== 'object') return false
  const { code, status, response, config } = error as ApiError & {
    response?: { status?: number }
    config?: { method?: string }
  }
  if (config?.method && config.method.toUpperCase() !== 'GET') return false
  const http = status ?? response?.status
  return http == null
    ? code === ErrorCode.NETWORK_ERROR || ['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT'].includes(code)
    : [500, 502, 503, 504].includes(http)
}

export interface ApiCallOptions {
  /** Explicit scope for verifying an admin selection before changing shared state. */
  saccoId?: string
  params?: Record<string, unknown>
  /**
   * Send an Idempotency-Key header. When `idempotencyKey` is also given, that
   * exact value is used (the caller owns generating it once per user action
   * and reusing it across retries — see `generateIdempotencyKey`); otherwise
   * a fresh key is generated per call, which only protects a single request,
   * not a retry of it.
   */
  idempotent?: boolean
  idempotencyKey?: string
  /** Retain tenant and date metadata returned alongside data. */
  preserveEnvelope?: boolean
  responseSchema?: ZodType
}

const GENERIC_BACKEND_MESSAGES = new Set(['Validation error', 'Request failed', 'Internal server error'])

// Preserve the backend body for workflows that inspect structured details.
function responseError(raw: unknown, status: number, correlation?: unknown): ApiError {
  const body = raw && typeof raw === 'object' ? raw as Record<string, any> : {}
  const nested = body.error && typeof body.error === 'object' ? body.error : {}
  const fields: Record<string, string[]> = {}
  function collect(value: unknown, key: string) {
    if (Array.isArray(value)) value.forEach(item => collect(item, key))
    else if (value && typeof value === 'object') {
      for (const [name, child] of Object.entries(value)) collect(child, key ? key + '.' + name : name)
    } else if (typeof value === 'string') (fields[key || 'detail'] ??= []).push(value)
  }
  const errors = body.errors ?? nested.fields ?? nested.errors
  if (errors) collect(errors, '')
  else if (Array.isArray(raw)) collect(raw, '')
  else if (status === 400 || status === 422) {
    for (const [name, value] of Object.entries(body)) if (Array.isArray(value) || (typeof value === 'string' && !['message','code','error_code','error','correlation_id'].includes(name))) collect(value, name)
  }
  const detail = Object.entries(fields).map(([key, values]) =>
    (['detail', 'non_field_errors'].includes(key) ? '' : key + ': ') + values.join(' ')).join(' ')
  const message = [body.error, nested.message, nested.detail, body.detail, body.message, raw]
    .find(value => typeof value === 'string' && value.trim() && !value.trim().startsWith('<'))
  const code = body.error_code ?? nested.code ?? body.code
  const guidance: Record<string, string> = {
    FEATURE_DISABLED: 'Not part of your plan' + (body.errors?.feature ? ' · ' + String(body.errors.feature.label ?? body.errors.feature.code ?? body.errors.feature).replace(/_/g, ' ') : ''),
    SCOPE_NOT_ALLOWED: 'You can only assign access within your own scope.',
    AI_BUDGET_EXCEEDED: 'AI limit reached for this month.',
    AGENT_PAUSED: 'This agent is paused.',
    STALE_OFFER: 'This offer changed. Review it again.',
    BATCH_CHANGED: 'Files changed, run the check again.',
    AI_UNAVAILABLE: 'The assistant is temporarily unavailable. Try again shortly.',
  }
  return {
    code: typeof code === 'string' ? code : 'HTTP_' + status,
    status,
    message: Object.prototype.hasOwnProperty.call(guidance, code) ? guidance[code] : detail && (!message || GENERIC_BACKEND_MESSAGES.has(message)) ? detail : message || 'Request failed.',
    fields: detail ? fields : undefined,
    field: nested.field ?? body.field,
    details: nested.details ?? body,
    correlationId: correlation ? String(correlation) : body.correlation_id,
  }
}

export async function apiCall<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  payload?: unknown,
  options?: ApiCallOptions
): Promise<T> {
  const config: AxiosRequestConfig = { method, url }

  if (options?.saccoId) config.headers = { 'X-Sacco-ID': options.saccoId }
  if (payload) config.data = payload
  if (options?.params) config.params = options.params
  if (typeof FormData !== 'undefined' && payload instanceof FormData) {
    config.headers = {
      ...config.headers,
      'Content-Type': undefined,
    }
  }

  if (options?.idempotencyKey) {
    config.headers = {
      ...config.headers,
      'Idempotency-Key': options.idempotencyKey,
    }
  } else if (options?.idempotent) {
    config.headers = {
      ...config.headers,
      'Idempotency-Key': generateRequestId(),
    }
  }

  try {
    const response = await axiosInstance(config)
    // Some views wrap a message-only success as {success, message, data: null}
    // (StandardResponseMixin.ok(None, message)) — treat null the same as
    // undefined so the top-level envelope (with `message`) is returned
    // instead of a bare `null` that fails any responseSchema.
    if (response.data?.success === false) throw responseError(response.data, response.status, response.headers['x-correlation-id'])
    const responseData = response.data?.data
    const data = !options?.preserveEnvelope && responseData !== undefined && responseData !== null ? responseData : response.data
    return options?.responseSchema ? (options.responseSchema.parse(data) as T) : (data as T)
  } catch (error: unknown) {
    if (error && typeof error === 'object' && 'code' in error && 'message' in error && !axios.isAxiosError(error)) throw error
    if (error && typeof error === 'object' && 'name' in error && error.name === 'ZodError') {
      const validationError: ApiError = {
        code: ErrorCode.VALIDATION_ERROR,
        message: 'The server returned data that does not match the app contract.',
        details: { issues: (error as { issues?: unknown }).issues },
      }
      throw validationError
    }

    if (axios.isCancel(error)) throw error
    if (axios.isAxiosError(error) && error.response) {
      const { data, status, headers } = error.response
      throw responseError(data, status, headers?.['x-correlation-id'])
    }
    const isTimeout =
      axios.isAxiosError(error) &&
      (error.code === 'ECONNABORTED' || /timeout/i.test(error.message ?? ''))
    const networkError: ApiError = {
      code: ErrorCode.NETWORK_ERROR,
      message: isTimeout
        ? 'The server is taking too long to respond (it may be waking up). Please try again in a moment.'
        : 'Unable to reach the server. Check your connection.',
    }
    throw networkError
  }
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return Math.random().toString(36).substring(2) + Date.now().toString(36)
}

/**
 * Generate an Idempotency-Key for a user-initiated action (a tap of
 * "Deposit"/"Withdraw"/"Apply"). Call this ONCE per action — e.g. in a
 * `useRef` at the top of the confirm screen/mutation hook — and reuse the
 * same value across any automatic retry or double-tap of that same action.
 * A fresh call/remount naturally means a fresh key for a genuinely new action.
 */
export function generateIdempotencyKey(): string {
  return generateRequestId()
}

