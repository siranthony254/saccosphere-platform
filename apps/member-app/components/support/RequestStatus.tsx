import type { SupportRequest } from '@saccosphere/api-client'
import { Badge } from '../ui/Badge'

const STATUS = {
  OPEN: { label: 'Waiting for a reply', variant: 'warning' },
  REPLIED: { label: 'Replied', variant: 'info' },
  RESOLVED: { label: 'Resolved', variant: 'success' },
} as const

export function RequestStatus({ status }: { status: SupportRequest['status'] }) {
  return <Badge {...STATUS[status]} />
}
