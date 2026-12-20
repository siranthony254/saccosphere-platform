import type { ApiError } from '@saccosphere/api-client'

export type SupportTopic = { value: string; label: string }

/** Topics the member's SACCO answers. Values match the backend. */
export const SACCO_TOPICS: SupportTopic[] = [
  { value: 'PAYMENT', label: 'A payment is missing or wrong' },
  { value: 'WITHDRAWAL', label: 'A withdrawal or refund is delayed' },
  { value: 'LOAN_DELAY', label: 'My loan has not been paid out' },
  { value: 'LOAN_BALANCE', label: 'My loan balance looks wrong' },
  { value: 'GUARANTOR', label: 'I did not agree to guarantee a loan' },
  { value: 'DIVIDEND', label: 'My dividend was not paid' },
  { value: 'STATEMENT', label: 'I cannot get my statement' },
  { value: 'CRB', label: 'A credit bureau (CRB) listing' },
  { value: 'FRAUD', label: 'I suspect fraud on my SACCO account' },
  { value: 'MEMBERSHIP', label: 'Joining, leaving or my member details' },
  { value: 'SACCO_OTHER', label: 'Something else about my SACCO' },
]

/** Topics SaccoSphere answers. */
export const APP_TOPICS: SupportTopic[] = [
  { value: 'SIGN_IN', label: 'Signing in or codes' },
  { value: 'APP_PROBLEM', label: 'A page or button is not working' },
  { value: 'ACCOUNT_SECURITY', label: 'Someone may have used my app account' },
  { value: 'APP_OTHER', label: 'Something else about the app' },
]

export const MIN_MESSAGE = 10
export const MAX_MESSAGE = 2000

/** The server's own sentence, plus the request it points to when one is already open. */
export function supportError(error: unknown): { message: string; requestId?: string } {
  const { fields, message } = (error ?? {}) as Partial<ApiError>
  const requestId = fields?.request_id?.[0]
  const first = fields?.detail?.[0] ?? Object.entries(fields ?? {}).find(([key]) => key !== 'request_id')?.[1]?.[0]
  return { message: first || message || 'Could not send. Please try again.', requestId }
}

export function shortDate(value: string): string {
  return new Date(value).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' })
}
