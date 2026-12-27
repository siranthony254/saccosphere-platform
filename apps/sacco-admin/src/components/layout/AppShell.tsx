import { ScopeBar } from '../ScopeBar'
import { AdminNotices } from '../AdminNotices'
import { LegalBanner } from '../LegalBanner'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { canOpen, pageEnabled } from '../../hooks/access'
import { defaultTerms } from '@saccosphere/schemas'
import { Link, Outlet, useNavigate } from 'react-router-dom'
import {
  type IconName, AdminBackground, AreaOverview, CommandPalette, FirstVisitGuide, GroupedNav, NavTopBar, RelatedLinks,
  groupItems, relatedItems, useAdminTheme, useNavMemory, usePaletteShortcut, type NavItem,
} from '@saccosphere/ui'
import { SACCO_ADMIN_AREAS, SACCO_ADMIN_KEYWORDS, SACCO_ADMIN_RELATED } from './navigation'
import { useLayoutStore } from '../../store/useLayoutStore'
import { useAuthStore } from '../../store/useAuthStore'
import { useSacco } from '../../hooks/useSacco'
import { getSaccoId } from '@saccosphere/api-client'
import { useLogout } from '../../hooks/useAuth'
import { useApplications } from '../../hooks/useApplications'
import { useAdminLoans } from '../../hooks/useLoans'
import { useKycQueue } from '../../hooks/useKyc'
import { useCapabilities } from '../../hooks/useCapabilities'
import { setActiveCurrency } from '@saccosphere/config'
import { useWaitingRequestCount } from '../../hooks/useSupportInbox'
import { useOwnTickets, usePlatformNotice } from '../../hooks/useTickets'

export function AppShell() {
  const { sidebarCollapsed, billingSuspended, setBillingSuspended } = useLayoutStore()
  const { user } = useAuthStore()
  const logout = useLogout()
  const navigate = useNavigate()
  const { data: sacco } = useSacco()
  // Offers the "Our SACCO" colour in Settings > Theme, built from this SACCO's brand colour.
  const { setBrandColor } = useAdminTheme()
  useEffect(() => { setBrandColor(sacco?.color ?? null) }, [sacco?.color, setBrandColor])
  const { data: applications } = useApplications({ status: 'PENDING' })
  const { data: loans } = useAdminLoans()
  const { data: kycQueue } = useKycQueue()
  const { isModuleEnabled, adminPermissions, data: access, isLoading: checkingAccess, isError: accessError } = useCapabilities()
  const terms = access?.terms ?? defaultTerms
  // F-22: money on every page below is shown in this SACCO's country
  // currency. Set during render (idempotent) so the pages see it at once.
  setActiveCurrency(access?.country)
  const { pathname } = useLocation()

  // Shared logout: revokes the refresh token server-side and clears the
  // React Query cache (the previous inline version did neither, so the next
  // admin on this browser could briefly see the last one's cached data).
  const handleLogout = async () => {
    await logout()
    setBillingSuspended(false)
    navigate('/login')
  }

  const pendingAppsCount = applications?.count ?? 0
  const pendingLoansCount = loans?.count ?? 0
  const waitingRequests = useWaitingRequestCount()
  const answeredTickets = useOwnTickets('REPLIED').data?.length ?? 0
  const { data: notice } = usePlatformNotice()
  const pendingKycCount = kycQueue?.length ?? 0


  const allowed = (path: string) => canOpen(path, adminPermissions)
  const NAV_ITEMS: { path: string; label: string; icon: IconName; badge: string | null; description: string }[] = [
    ...(access?.admin_permissions?.includes('BRANCH_VIEW') ? [{ path: '/branches', label: 'Branches', icon: 'users' as IconName, badge: null, description: 'Branches' }] : []),
    ...(access?.admin_permissions?.some(code => code === 'TELLER_TRANSACT' || code === 'TELLER_VIEW') ? [{ path: '/cash-counter', label: 'Cash counter', icon: 'banknote' as IconName, badge: null, description: 'Cash deposits and withdrawals at the branch, tills and the branch vault.' }] : []),
    ...(access?.admin_permissions?.includes('SALARY_RUN_VIEW') ? [{ path: '/salaries', label: 'Salaries into FOSA', icon: 'banknote' as IconName, badge: null, description: "An employer's salary file, paid into each member's FOSA account after a second person approves." }] : []),
    ...(access?.admin_permissions?.includes('ADMIN_AI_ASK') ? [{ path: '/ask', label: 'Ask AI', icon: 'message' as IconName, badge: null, description: 'Ask a question about your own figures and get a short answer showing the figures it used.' }] : []),
    ...(access?.admin_permissions?.includes('AI_SETTINGS_VIEW') ? [{ path: '/ai-settings', label: 'AI usage and limits', icon: 'users' as IconName, badge: null, description: 'AI usage and limits' }] : []),
    ...(access?.admin_permissions?.includes('FEE_TARIFF_VIEW') ? [{ path: '/settings/fees', label: 'Fees', icon: 'receipt' as IconName, badge: null, description: 'The fees your SACCO charges, such as cash at the counter. Each change needs a second person and members are told.' }] : []),
    ...(access?.admin_permissions?.includes('RULEBOOK_VIEW') ? [{ path: '/settings/rules', label: 'Rule book', icon: 'shield-check' as IconName, badge: null, description: 'The rules your SACCO follows: notice periods, complaint deadlines and loan limits. You can make legal rules stricter, never looser.' }] : []),
    ...(access?.admin_permissions?.includes('APPROVAL_POLICY_VIEW') ? [{ path: '/settings/approvals', label: 'Approval levels', icon: 'user-check' as IconName, badge: null, description: 'Who can approve each kind of request: the whole SACCO, a region or a branch. Making a level less strict needs a second person.' }] : []),
    ...(access?.admin_permissions?.includes('AGENT_VIEW') ? [{ path: '/agents', label: 'Agents', icon: 'users' as IconName, badge: null, description: 'Agents' }] : []),
    { path: '/dashboard', label: 'Dashboard', icon: 'dashboard', badge: null, description: "A snapshot of your SACCO right now — members, savings, loans and what needs your attention today." },
    { path: '/approvals', label: 'Maker-Checker', icon: 'user-check', badge: null, description: 'Sensitive actions that need a second admin to approve before they take effect, so no single person can move money alone.' },
    { path: '/members', label: terms.members.charAt(0).toUpperCase() + terms.members.slice(1), icon: 'users', badge: null, description: 'Search, view and manage everyone who belongs to this SACCO.' },
    { path: '/member-requests', label: 'Member requests', icon: 'message', badge: waitingRequests > 0 ? (waitingRequests > 99 ? '99+' : String(waitingRequests)) : null, description: 'Problems your members reported from the app. Reply and resolve them here.' },
    { path: '/applications', label: 'Applications', icon: 'file-text', badge: pendingAppsCount > 0 ? String(pendingAppsCount) : null, description: 'People who have applied to join this SACCO and are waiting on your decision.' },
    { path: '/loans', label: 'Loan approvals', icon: 'coins', badge: pendingLoansCount > 0 ? String(pendingLoansCount) : null, description: 'Loan requests waiting for a decision, plus every loan already issued.' },
    { path: '/disbursements', label: 'Disbursements', icon: 'send', badge: null, description: 'Money being paid out to members — track every disbursement and its status.' },
    { path: '/collections', label: 'Collections', icon: 'phone', badge: null, description: 'Follow-ups and call logs for members who are behind on repayments.' },
    { path: '/exits', label: 'Exits & claims', icon: 'id-card', badge: null, description: 'Members leaving the SACCO, and the savings/dividend payouts owed to them on exit.' },
    { path: '/checkoff', label: 'Payroll check-off', icon: 'banknote', badge: null, description: "Employers who deduct members' contributions straight from payroll and send them to this SACCO." },
    { path: '/contributions', label: 'Contributions', icon: 'download', badge: null, description: 'A live feed of every deposit and contribution coming in from members.' },
    { path: '/ledger', label: 'General Ledger', icon: 'file-text', badge: null, description: "This SACCO's full accounting record — every transaction, double-entry, in one place." },
    { path: '/dividends', label: 'Dividends', icon: 'gem', badge: null, description: 'Calculate and pay out each year\'s profit share to members based on their savings and share capital.' },
    { path: '/sms', label: 'Bulk SMS', icon: 'message', badge: null, description: 'Send a text message to many members at once — announcements, reminders, or alerts.' },
    { path: '/reports', label: 'Reports', icon: 'bar-chart', badge: null, description: "Summaries of this SACCO's performance — growth, loans, savings and more." },
    { path: '/reports/archive', label: 'Past reports', icon: 'file-text', badge: null, description: 'Reports your SACCO made before SaccoSphere, or outside it — regulator returns, audited accounts, AGM reports — kept in one place.' },
    { path: '/returns', label: 'Statutory Returns', icon: 'landmark', badge: null, description: 'The official reports this SACCO must file with the regulator (SASRA) on a schedule.' },
    { path: '/dormancy', label: 'Dormant Accounts & UFAA', icon: 'alert-triangle', badge: null, description: 'Savings that have gone quiet, outreach to reactivate them, and surrendering unclaimed funds to UFAA when required.' },
    { path: '/bill-manager', label: 'Bill Manager', icon: 'receipt', badge: null, description: "Send M-Pesa invoices for a member's loan repayment or savings target, with automatic payment notifications." },
    { path: '/suspense', label: 'Suspense Account', icon: 'alert-triangle', badge: null, description: "M-Pesa payments that arrived but couldn't be matched to a member automatically — clear them to the right person or refund them." },
    { path: '/insider-lending', label: 'Insider Lending', icon: 'user-check', badge: null, description: "Board/staff/relative loan declarations, payslip-based affordability inputs, and the insider loan report." },
    { path: '/statement-import', label: 'Bank Statement Import', icon: 'upload', badge: null, description: "Upload a paybill/bank statement to reconcile it against what the platform actually recorded." },
    { path: '/bank-statements', label: 'Bank account statements', icon: 'landmark', badge: null, description: "Upload your bank account statement (Excel, CSV or PDF) to see what is in the bank but not in the books, and the other way round." },
    { path: '/aml', label: 'AML & Fraud', icon: 'shield-check', badge: null, description: 'Flags suspicious transactions and member activity that may need to be reported to authorities.' },
    { path: '/governance', label: 'AGM & Governance', icon: 'landmark', badge: null, description: "Run annual general meetings, elections and committee votes, and keep a record of what was decided." },
    // P24: sector-pack nav items are gated on the tenant's resolved
    // capabilities, not shown unconditionally — a confirmed-OTHER (or
    // unconfirmed self-declared) SACCO gets none of these by default,
    // and a superadmin override can grant/revoke them independent of
    // sector. Gated on each pack's primary/entry module.
    ...(isModuleEnabled('lending.assets') ? [{ path: '/lending', label: 'Lending Primitives', icon: 'coins' as IconName, badge: null, description: 'Shared tools for loans backed by an asset (a vehicle, device, equipment) or by irregular income.' }] : []),
    ...(isModuleEnabled('agriculture.produce_tracking') ? [{ path: '/agriculture', label: 'Agriculture Pack', icon: 'leaf' as IconName, badge: null, description: 'Tools for farming SACCOs — tracking produce sold to buyers, seasonal loans timed to harvest, and buyer payment issues.' }] : []),
    ...(isModuleEnabled('agriculture.dairy') ? [{ path: '/agriculture/dairy', label: 'Dairy', icon: 'leaf' as IconName, badge: null, description: 'Milk brought in at each centre, the milk price, and farm supplies farmers take on credit.' }] : []),
    ...(isModuleEnabled('agriculture.coffee') ? [{ path: '/agriculture/coffee', label: 'Coffee', icon: 'leaf' as IconName, badge: null, description: 'Cherry weighed at each factory through the season, then paid per kg in rounds once the coffee is sold.' }] : []),
    ...(isModuleEnabled('transport.vehicle_compliance') ? [{ path: '/transport', label: 'Transport Pack', icon: 'truck' as IconName, badge: null, description: 'Tools for matatu/boda SACCOs — vehicle registration, driver/conductor assignment, and daily route-levy collection.' }] : []),
    ...(isModuleEnabled('education.institution_registry') ? [{ path: '/education', label: 'Education Pack', icon: 'graduation-cap' as IconName, badge: null, description: 'Tools for teacher/school SACCOs — school fee loans, bursary funds, and device financing.' }] : []),
    ...(isModuleEnabled('healthcare.health_facility_registry') ? [{ path: '/healthcare', label: 'Healthcare Pack', icon: 'activity' as IconName, badge: null, description: 'Tools for health-worker SACCOs — emergency loans, training/CPD financing, and equipment loans.' }] : []),
    ...(isModuleEnabled('government.gov_payroll_checkoff') ? [{ path: '/government', label: 'Government Pack', icon: 'landmark' as IconName, badge: null, description: 'Tools for public-sector SACCOs — government employer registration, transfer tracking, and retirement advances.' }] : []),
    ...(isModuleEnabled('technology.remote_employer_verification') ? [{ path: '/technology', label: 'Technology Pack', icon: 'cpu' as IconName, badge: null, description: 'Tools for tech-sector SACCOs — verifying remote/foreign employers and financing work devices.' }] : []),
    ...(isModuleEnabled('finance.voluntary_investment_products') ? [{ path: '/finance', label: 'Finance Pack', icon: 'gem' as IconName, badge: null, description: 'Fixed-deposit investment products, chama/group joint accounts, and member growth statements.' }] : []),
    ...(isModuleEnabled('retail.agent_collection') ? [{ path: '/retail', label: 'Retail Pack', icon: 'receipt' as IconName, badge: null, description: 'Tools for market-trader SACCOs — daily field-agent collections, table-banking groups, and invoice financing.' }] : []),
    // P34/P35/P36: cross-sector — always shown, not gated on any module.
    { path: '/treasury', label: 'Treasury & Investments', icon: 'bar-chart', badge: null, description: "A record of this SACCO's own investments — fixed deposits, bonds, shares — and the interest they earn." },
    { path: '/welfare', label: 'Welfare Fund', icon: 'handshake', badge: null, description: 'A fund members pay into that helps with hardship — bereavement, medical bills — on a case-by-case basis.' },
    { path: '/credit-bureau', label: 'Credit Bureau', icon: 'id-card', badge: null, description: "A member's internal credit score, a shareable repayment history, and reports sent to credit reference bureaus." },
    ...(access?.admin_permissions?.includes('INTELLIGENCE_VIEW') ? [{ path: '/intelligence', label: 'Intelligence', icon: 'bar-chart' as IconName, badge: null, description: 'Add-on views of your loans, risk, cash, members and board measures, worked out every night.' }] : []),
    { path: '/analytics/liquidity-npl', label: 'Liquidity & NPL', icon: 'trending-down', badge: null, description: 'Early-warning view of cash on hand and loans at risk of default.' },
    { path: '/legal', label: 'Terms and policies', icon: 'file-text', badge: null, description: "SaccoSphere's terms, billing terms, data processing agreement and policies: read them, acknowledge changes or raise a concern." },
    { path: '/billing', label: 'SaaS Billing', icon: 'receipt', badge: null, description: "Check SACCO pricing, onboarding invoices and monthly charges." },
    { path: '/kyc', label: 'KYC Review', icon: 'scan-face', badge: pendingKycCount > 0 ? String(pendingKycCount) : null, description: "Review members' submitted ID documents and approve or reject their identity verification." },
    { path: '/roles', label: 'Roles', icon: 'user-check', badge: null, description: 'Manage which staff members have admin access, and what each one is allowed to do.' },
    { path: '/import', label: 'Import', icon: 'upload', badge: null, description: 'Bulk-upload members or records from a spreadsheet instead of entering them one by one.' },
    { path: '/external-guarantors', label: 'External Guarantors', icon: 'handshake', badge: null, description: "People outside this SACCO who have agreed to guarantee a member's loan." },
    { path: '/contact-saccosphere', label: 'Contact SaccoSphere', icon: 'phone', badge: answeredTickets > 0 ? String(answeredTickets) : null, description: 'Report a fault or ask SaccoSphere a question, and read the answers.' },
    { path: '/settings', label: 'Settings', icon: 'settings', badge: null, description: "This SACCO's own configuration — policies, limits, and how the platform behaves for your members." },
  ]


  const membersLabel = terms.members.charAt(0).toUpperCase() + terms.members.slice(1)
  const shown: NavItem[] = NAV_ITEMS.filter(item => pageEnabled(access, item.path) && allowed(item.path))
    .map(item => ({ ...item, keywords: SACCO_ADMIN_KEYWORDS[item.path] }))
  const navKey = shown.map(item => item.path + (item.badge ?? '')).join('|')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sections = useMemo(() => groupItems(shown, SACCO_ADMIN_AREAS.map(area =>
    area.id === 'members' ? { ...area, label: membersLabel } : area)), [navKey, membersLabel])
  const memory = useNavMemory('sacco-admin.' + (user?.id ?? 'anyone') + '.' + (getSaccoId() ?? ''))
  const [searching, setSearching] = useState(false)
  usePaletteShortcut(useCallback(() => setSearching(true), []))
  const { recordVisit } = memory
  const visited = sections.flatMap(section => section.items).find(item => item.path === pathname)?.path
  useEffect(() => { if (visited && visited !== '/dashboard') recordVisit(visited) }, [visited, recordVisit])
  const related = relatedItems(SACCO_ADMIN_RELATED, shown, pathname)

  return (
    <div className="admin-shell flex h-dvh overflow-hidden font-sans bg-surface-2 text-ink">
      {/* Sidebar */}
      <aside className={`admin-sidebar bg-navy-950 flex min-h-0 flex-col transition-[width] duration-200 shrink-0 border-r border-white/5 ${sidebarCollapsed ? 'w-[60px]' : 'w-[210px]'}`}>
        {/* Logo */}
        <div className="pt-[18px] pb-[14px] px-4 border-b border-white/5">
          {!sidebarCollapsed && (
            <>
              <div className="font-bold text-[15px] text-white font-serif">SaccoSphere</div>
              <div className="text-[10px] text-white/30 mt-0.5">{terms.organisation} Admin Portal</div>
            </>
          )}
          {sidebarCollapsed && <div className="text-lg text-center font-serif text-white">S</div>}
        </div>

        {/* SACCO chip */}
        {!sidebarCollapsed && (
          <div className="mx-2.5 my-3 bg-mint-700/25 border border-mint-700/35 rounded-lg py-2 px-2.5">
            <div className="text-[13px] font-semibold text-mint-400">{sacco?.name ? String(sacco.name).toUpperCase() : 'SACCO'}</div>
            <div className="text-[10px] text-white/35">{user?.first_name} {user?.last_name} · Admin</div>
          </div>
        )}

        {/* Nav: areas that open to show the pages this person may open */}
        <nav aria-label="Main menu" className="min-h-0 flex-1 overflow-y-auto pt-2 pb-2">
          <GroupedNav sections={sections} pathname={pathname} collapsed={sidebarCollapsed} tone="mint"
            memory={memory} onNavigate={navigate} areaPath={id => '/area/' + id} />
        </nav>

        {getSaccoId() && <button className="p-2 text-xs text-white" title="Choose another SACCO"
          onClick={() => window.location.replace('/dashboard')}>{sidebarCollapsed ? '↔' : 'Switch ' + terms.organisation}</button>}
        {/* User footer */}
        <div className="border-t border-white/5 p-2.5">
          <div className="flex items-center gap-2 py-1.5 px-1.5 cursor-pointer hover:bg-white/5 rounded-md transition-colors" onClick={handleLogout}>
            <div className="w-7 h-7 rounded-full bg-mint-700 flex items-center justify-center text-[10px] font-semibold text-white shrink-0">
              {user?.first_name?.[0]}{user?.last_name?.[0]}
            </div>
            {!sidebarCollapsed && (
              <div>
                <div className="text-[11px] font-medium text-white/70">{user?.first_name} {user?.last_name}</div>
                <div className="text-[9px] text-white/30">Sign out</div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main */}
      <AdminBackground>
        {billingSuspended && (
          <div role="alert" className="flex flex-wrap items-center gap-3 border-b border-red-200 bg-red-50 px-5 py-2.5 text-sm text-red-800">
            <p className="flex-1">
              Your last change was not saved. This SACCO is suspended over an unpaid invoice: you can still view
              records, but changes are blocked until it is paid.
            </p>
            <Link to="/billing" className="font-semibold underline">View invoices</Link>
            <Link to="/contact-saccosphere" className="font-semibold underline">Ask for help</Link>
            <button type="button" onClick={() => setBillingSuspended(false)} className="underline">Dismiss</button>
          </div>
        )}
        {notice && (
          <p role="status" className="border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-sm text-amber-700">
            <strong>From SaccoSphere:</strong> {notice.message}
          </p>
        )}
        <div className="admin-topbar">
          <NavTopBar sections={sections} pathname={pathname} memory={memory} onNavigate={navigate}
            onSearch={() => setSearching(true)} tone="mint" />
        </div>
        <CommandPalette open={searching} onClose={() => setSearching(false)} sections={sections} memory={memory} onNavigate={navigate} />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <AdminNotices />
          <LegalBanner />
          <ScopeBar />
          {pathname === '/dashboard' && !checkingAccess && <FirstVisitGuide sections={sections} memory={memory}
            onNavigate={navigate} areaPath={id => '/area/' + id} portal={terms.organisation + ' admin portal'} />}
          {pathname.startsWith('/area/') ? <AreaPage sections={sections} onNavigate={navigate} /> :
            checkingAccess ? <p className="p-5">Checking access…</p> :
            accessError ? <p role="alert" className="p-5">Unable to verify access. Refresh to try again.</p> :
            !pageEnabled(access, pathname) ? <p role="alert" className="p-5">This feature is not part of your plan.</p> :
            !allowed(pathname) ? <p role="alert" className="p-5">Your role does not include this page.</p> :
            <><RelatedLinks items={related} onNavigate={navigate} /><div key={pathname} className="page-enter"><Outlet /></div></>}
        </main>
      </AdminBackground>
    </div>
  )
}

/** /area/:id - the pages of one menu area this person may open. */
function AreaPage({ sections, onNavigate }: { sections: ReturnType<typeof groupItems>; onNavigate: (path: string) => void }) {
  const id = useLocation().pathname.split('/')[2]
  return <AreaOverview section={sections.find(section => section.id === id)} onNavigate={onNavigate} />
}
