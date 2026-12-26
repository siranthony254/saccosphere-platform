import { Navigate } from 'react-router-dom'
import { canOpen, pageEnabled } from '../../hooks/access'
import { useCapabilities } from '../../hooks/useCapabilities'
import { SACCO_ADMIN_AREAS } from './navigation'

/** Where someone lands after signing in: the dashboard when their role shows
 *  any of its figures, otherwise the first page of their work (a teller lands
 *  on the cash counter, a loan officer on loan approvals). */
export function HomeRedirect() {
  const { data, adminPermissions, isLoading } = useCapabilities()
  if (isLoading) return <p className="p-5">Checking access…</p>
  const permissions = adminPermissions ?? []
  const seesDashboard = permissions.some(code => code.startsWith('DASHBOARD_') && code.endsWith('_VIEW'))
  const first = SACCO_ADMIN_AREAS.flatMap(area => area.paths)
    .find(path => path !== '/dashboard' && pageEnabled(data, path) && canOpen(path, permissions))
  return <Navigate to={seesDashboard || !first ? '/dashboard' : first} replace />
}
