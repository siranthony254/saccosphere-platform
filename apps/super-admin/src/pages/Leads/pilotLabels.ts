import type { PilotStage } from '@saccosphere/api-client'

export const STAGES: PilotStage[] = [
  'NOT_SENT', 'SENT', 'VISITED', 'TRIED_DEMO', 'REPLIED', 'MEETING', 'JOINED', 'DECLINED',
]

export const STAGE_LABEL: Record<PilotStage, string> = {
  NOT_SENT: 'Not sent',
  SENT: 'Sent',
  VISITED: 'Visited',
  TRIED_DEMO: 'Tried the demo',
  REPLIED: 'Replied',
  MEETING: 'Meeting',
  JOINED: 'Joined',
  DECLINED: 'Not interested',
}

export const STAGE_VARIANT: Record<PilotStage, 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'violet'> = {
  NOT_SENT: 'neutral',
  SENT: 'info',
  VISITED: 'info',
  TRIED_DEMO: 'violet',
  REPLIED: 'warning',
  MEETING: 'warning',
  JOINED: 'success',
  DECLINED: 'neutral',
}

export function formatDate(value: string | null, withTime = false): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-KE', {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' as const } : {}),
    timeZone: 'Africa/Nairobi',
  })
}

export const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback
