import { availableApis } from '@saccosphere/schemas'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AdminNotices } from '../AdminNotices'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  type IconName, AdminBackground, AreaOverview, CommandPalette, FirstVisitGuide, GroupedNav, NavTopBar, RelatedLinks,
  groupItems, relatedItems, useNavMemory, usePaletteShortcut,
} from '@saccosphere/ui'
import { SUPER_ADMIN_AREAS, SUPER_ADMIN_KEYWORDS, SUPER_ADMIN_RELATED } from './navigation'
import { useAuthStore } from '../../store/useAuthStore'
import { useLogout } from '../../hooks/useAuth'
import { useNewDemoRequestCount } from '../../hooks/useDemoRequests'
import { useWaitingRequestCount } from '../../hooks/useSupportInbox'
import { useSaccoTickets } from '../../hooks/useTickets'

const NAV_ITEMS: { path: string; label: string; icon: IconName; badge: string | null; live?: boolean; description: string }[] = [
  { path: '/overview',     label: 'System overview',    icon: 'globe',            badge: null, description: 'A top-level snapshot of the whole platform — every SACCO, at a glance.' },
  { path: '/pilot', label: 'Pilot SACCOs', icon: 'handshake', badge: null, description: 'Invite SACCOs to the pilot and follow each one from invitation to joining.' },
  { path: '/demo-requests', label: 'Demo Requests',     icon: 'handshake',        badge: null, description: "SACCOs that asked for a demo on the public website — follow up and track each one." },
  { path: '/sacco-support', label: 'SACCO support',     icon: 'building',         badge: null, description: 'SACCOs asking for help, and the notice shown on every SACCO portal.' },
  { path: '/member-requests', label: 'Member requests', icon: 'message',          badge: null, description: 'Problems members reported about the app — reply within 2 business days.' },
  { path: '/saccos',       label: 'All SACCOs',         icon: 'building',         badge: null, description: 'Every SACCO using this platform — open one to see or change its own settings.' },
  { path: '/members',      label: 'All Members',        icon: 'users',            badge: null, description: 'Every member across every SACCO on the platform.' },
  { path: '/transactions', label: 'Transactions',       icon: 'arrow-left-right', badge: null, live: true, description: 'A live feed of money moving through the platform right now, across every SACCO.' },
  { path: '/roles',        label: 'Role Management',    icon: 'shield',           badge: null, description: 'Manage which platform staff have access here, and what each one is allowed to do.' },
  { path: '/kyc',          label: 'KYC Review',         icon: 'scan-face',        badge: null, description: "Review submitted ID documents and approve or reject a member's identity verification." },
  { path: '/payment-onboarding', label: 'Payment Onboarding', icon: 'landmark', badge: null, description: "Set up and verify a SACCO's M-Pesa/payment credentials before it can take live payments." },
  { path: '/approvals',    label: 'Maker-Checker & Grants', icon: 'shield-check', badge: null, description: 'Sensitive platform-wide actions waiting on a second approval before they take effect.' },
  { path: '/countries', label: 'Countries', icon: 'landmark', badge: null, description: 'Countries the platform runs in: currency, phone numbers, time zone and providers.' },
  { path: '/rules', label: 'Rule book', icon: 'shield-check', badge: null, description: 'Country rules every SACCO follows: notice periods, complaint deadlines and loan limits. Sensitive changes need a second person.' },
  { path: '/features', label: 'Feature switches', icon: 'clipboard-list', badge: null, description: 'Manage platform availability and pilot organisations.' },
  { path: '/sectors',      label: 'Sector Gating',      icon: 'clipboard-list',   badge: null, description: "Decide which SACCO belongs to which industry (agriculture, transport, etc.) and which features that unlocks for it." },
  { path: '/migration-toolkit', label: 'Migration Toolkit', icon: 'upload',       badge: null, description: "Bring a brand-new pilot SACCO's historical members, balances and loans onto the platform in bulk." },
  { path: '/disbursement-disputes', label: 'Disbursement Disputes', icon: 'alert-triangle', badge: null, description: 'Cases where a payout to a member went wrong or is being disputed.' },
  { path: '/audit-logs',   label: 'Audit Logs',         icon: 'clipboard-list',   badge: null, description: 'A permanent record of who did what, and when, across the platform.' },
  { path: '/billing',      label: 'Billing & Invoices', icon: 'receipt',          badge: null, description: "Review pricing quotes, onboarding invoices, monthly charges and group headcounts." },
  { path: '/prices', label: 'Prices & services', icon: 'receipt', badge: null, description: 'Every price SaccoSphere charges: plans, Connect services, Intelligence, AI plans and AI costs, transaction fees and prices agreed with one SACCO.' },
  { path: '/legal-documents', label: 'Terms and policies', icon: 'file-text', badge: null, description: 'The platform terms, billing terms, privacy notice and other documents SACCOs and members agree to. Edit a version, a second super admin approves it, and everyone affected is told.' },
  { path: '/commercial-terms', label: 'Commercial terms', icon: 'receipt', badge: null, description: 'Our terms with SACCOs: VAT, contract length, renewal and notice, yearly price, packages and who may accept an offer.' },
  { path: '/report-kinds', label: 'Past report kinds', icon: 'file-text', badge: null, description: 'The kinds of past report SACCOs keep in their archive, and how many each keeps. SaccoSphere never opens the files.' },
  { path: '/intelligence', label: 'Intelligence modules', icon: 'activity', badge: null, description: 'Paid Intelligence add-ons: their prices, and switching a module on or off for a SACCO.' },
  { path: '/contracts', label: 'Contracts & offers', icon: 'handshake', badge: null, description: 'Offers SACCOs accept online, and every contract: renewal, notice, yearly billing, refunds and data at the end.' },
  { path: '/revenue',     label: 'Revenue',            icon: 'activity',         badge: null, description: 'Compare invoiced and paid amounts by billing month and SACCO.' },
  { path: '/compliance',   label: 'Compliance',         icon: 'shield-check',     badge: null, description: 'Platform-wide regulatory flags and compliance checks across every SACCO.' },
  { path: '/system',       label: 'System & API health', icon: 'activity',        badge: null, description: 'Is everything running normally? Server status, uptime and error rates.' },
]

export function AppShell() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const logout = useLogout()

  const newDemoRequests = useNewDemoRequestCount()
  const waitingRequests = useWaitingRequestCount()
  const waitingTickets = useSaccoTickets('OPEN').data?.length ?? 0
  const navItems = useMemo(() => {
    const counts: Record<string, number> = { '/demo-requests': newDemoRequests, '/member-requests': waitingRequests, '/sacco-support': waitingTickets }
    return NAV_ITEMS.filter(item => (item.path !== '/features' || availableApis.featureSwitches) && (item.path !== '/rules' || availableApis.rulebook) && (item.path !== '/report-kinds' || availableApis.reportArchive) && (item.path !== '/intelligence' || availableApis.intelligence) && (item.path !== '/prices' || availableApis.prices) && (item.path !== '/legal-documents' || availableApis.legalDocs)).map(item => {
      const count = counts[item.path] ?? 0
      const shown = { ...item, keywords: SUPER_ADMIN_KEYWORDS[item.path] }
      return count > 0 ? { ...shown, badge: count > 99 ? '99+' : String(count) } : shown
    })
  }, [newDemoRequests, waitingRequests, waitingTickets])
  const sections = useMemo(() => groupItems(navItems, SUPER_ADMIN_AREAS), [navItems])
  const { pathname } = useLocation()
  const memory = useNavMemory('super-admin.' + (user?.id ?? 'anyone'))
  const [searching, setSearching] = useState(false)
  usePaletteShortcut(useCallback(() => setSearching(true), []))
  const { recordVisit } = memory
  const visited = navItems.find(item => item.path === pathname)?.path
  useEffect(() => { if (visited && visited !== '/overview') recordVisit(visited) }, [visited, recordVisit])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="admin-shell flex h-dvh overflow-hidden font-sans bg-surface-2 text-ink">
      {/* Sidebar — dark slate, distinct from SACCO admin */}
      <aside className="admin-sidebar w-[220px] bg-navy-950 flex min-h-0 flex-col shrink-0 border-r border-white/5">
        {/* Logo */}
        <div className="pt-[18px] pb-[14px] px-4 border-b border-white/5">
          <div className="font-bold text-base text-white font-serif">SaccoSphere</div>
          <div className="text-[10px] text-white/25 mt-0.5">Super Admin · Platform control</div>
        </div>

        {/* Super admin chip — indigo accent (different from SACCO admin's green) */}
        <div className="mx-2.5 my-3 bg-gradient-to-br from-indigo-500/25 to-violet-500/25 border border-indigo-500/35 rounded-lg py-2 px-2.5">
          <div className="text-[13px] font-semibold text-indigo-300">{user?.first_name} {user?.last_name}</div>
          <div className="text-[10px] text-indigo-300/50">CEO · SaccoSphere</div>
        </div>

        {/* Nav: areas that open to show their pages */}
        <nav aria-label="Main menu" className="min-h-0 flex-1 overflow-y-auto pt-2 pb-2">
          <GroupedNav sections={sections} pathname={pathname} tone="indigo" memory={memory}
            onNavigate={navigate} areaPath={id => '/area/' + id} />
        </nav>

        {/* Footer */}
        <div className="border-t border-white/5 p-2.5">
          <div 
            className="flex items-center gap-2 py-1.5 px-1.5 cursor-pointer hover:bg-white/5 rounded-md transition-colors" 
            onClick={handleLogout}
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center text-[11px] font-semibold text-white shrink-0">
              {user?.first_name?.[0]}{user?.last_name?.[0]}
            </div>
            <div>
              <div className="text-[11px] font-medium text-white/75">{user?.first_name} {user?.last_name}</div>
              <div className="text-[9px] text-white/25">Sign out</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <AdminBackground>
        <div className="admin-topbar">
          <NavTopBar sections={sections} pathname={pathname} memory={memory} onNavigate={navigate}
            onSearch={() => setSearching(true)} tone="indigo" />
        </div>
        <CommandPalette open={searching} onClose={() => setSearching(false)} sections={sections} memory={memory} onNavigate={navigate} />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <AdminNotices />
          {pathname === '/overview' && <FirstVisitGuide sections={sections} memory={memory} onNavigate={navigate}
            areaPath={id => '/area/' + id} portal="super admin portal" />}
          {pathname.startsWith('/area/')
            ? <AreaOverview section={sections.find(section => section.id === pathname.split('/')[2])} onNavigate={navigate} />
            : <><RelatedLinks items={relatedItems(SUPER_ADMIN_RELATED, navItems, pathname)} onNavigate={navigate} /><div key={pathname} className="page-enter"><Outlet /></div></>}
        </main>
      </AdminBackground>
    </div>
  )
}

