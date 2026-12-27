import { availableApis } from '@saccosphere/schemas'
import { FeatureSwitches } from './pages/Saccos/FeatureSwitches'
import { IntelligenceModules } from './pages/Commercial/IntelligenceModules'
import { Prices } from './pages/Commercial/Prices'
import { CountryRules } from './pages/Rules/CountryRules'
import { PilotOutreach } from './pages/Leads/PilotOutreach'
import { Countries } from './pages/Countries/Countries'
import { CommercialTerms } from './pages/Commercial/CommercialTerms'
import { LegalDocuments } from './pages/Legal/LegalDocuments'
import { Contracts } from './pages/Commercial/Contracts'
import { ReportKinds } from './pages/Reports/ReportKinds'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { RequireAuth } from './components/auth/RequireAuth'
import { Login } from './pages/Auth/Login'
import { Overview } from './pages/Overview'
import { SaccosList } from './pages/Saccos/SaccosList'
import { SaccoDetail } from './pages/Saccos/SaccoDetail'
import { MembersList } from './pages/Members/MembersList'
import { TransactionsFeed } from './pages/Transactions/TransactionsFeed'
import { Revenue } from './pages/Revenue/Revenue'
import { Compliance } from './pages/Compliance/Compliance'
import { PlatformSettings } from './pages/Settings/PlatformSettings'
import { Roles } from './pages/Roles/Roles'
import { KycReview } from './pages/Kyc/KycReview'
import { AuditLogs } from './pages/AuditLogs/AuditLogs'
import { Billing } from './pages/Billing/Billing'
import { SystemHealth } from './pages/System/SystemHealth'
import { DisbursementDisputes } from './pages/Disputes/DisbursementDisputes'
import { PaymentOnboarding } from './pages/PaymentOnboarding/PaymentOnboarding'
import { ApprovalsList } from './pages/Approvals/ApprovalsList'
import { SectorManagement } from './pages/Saccos/SectorManagement'
import { MigrationToolkit } from './pages/MigrationToolkit/MigrationToolkit'
import { DemoRequests } from './pages/Leads/DemoRequests'
import { MemberRequests } from './pages/Support/MemberRequests'
import { SaccoSupport } from './pages/Support/SaccoSupport'

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Navigate to="/overview" replace /> },
      { path: 'dashboard', element: <Navigate to="/overview" replace /> },
      { path: 'overview', element: <Overview /> },
      // The menu areas' overview pages; AppShell draws them.
      { path: 'area/:id', element: null },
      { path: 'saccos', element: <SaccosList /> },
      { path: 'saccos/:id', element: <SaccoDetail /> },
      { path: 'members', element: <MembersList /> },
      { path: 'transactions', element: <TransactionsFeed /> },
      { path: 'revenue', element: <Revenue /> },
      { path: 'compliance', element: <Compliance /> },
      { path: 'system', element: <SystemHealth /> },
      { path: 'settings', element: <PlatformSettings /> },
      { path: 'roles', element: <Roles /> },
      { path: 'kyc', element: <KycReview /> },
      { path: 'disbursement-disputes', element: <DisbursementDisputes /> },
      { path: 'payment-onboarding', element: <PaymentOnboarding /> },
      { path: 'approvals', element: <ApprovalsList /> },
      { path: 'rules', element: availableApis.rulebook ? <CountryRules /> : <Navigate to="/overview" replace /> },
      { path: 'settings/rules', element: <Navigate to="/rules" replace /> },
      { path: 'intelligence', element: availableApis.intelligence ? <IntelligenceModules /> : <Navigate to="/overview" replace /> },
      { path: 'features', element: availableApis.featureSwitches ? <FeatureSwitches /> : <Navigate to="/overview" replace /> },
      { path: 'sectors', element: <SectorManagement /> },
      { path: 'migration-toolkit', element: <MigrationToolkit /> },
      { path: 'audit-logs', element: <AuditLogs /> },
      { path: 'billing', element: <Billing /> },
      { path: 'pilot', element: <PilotOutreach /> },
      { path: 'countries', element: <Countries /> },
      { path: 'commercial-terms', element: <CommercialTerms /> },
      { path: 'legal-documents', element: availableApis.legalDocs ? <LegalDocuments /> : <Navigate to="/overview" replace /> },
      { path: 'prices', element: availableApis.prices ? <Prices /> : <Navigate to="/overview" replace /> },
      { path: 'contracts', element: <Contracts /> },
      { path: 'report-kinds', element: availableApis.reportArchive ? <ReportKinds /> : <Navigate to="/overview" replace /> },
      { path: 'demo-requests', element: <DemoRequests /> },
      { path: 'member-requests', element: <MemberRequests /> },
      { path: 'sacco-support', element: <SaccoSupport /> },
      { path: '*', element: <Navigate to="/overview" replace /> },
    ],
  },
])
