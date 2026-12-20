import { isLive } from './releases'

// Market-context figures (not live-fetched — no endpoint serves these).
// Source: SASRA Sacco Supervision Annual Report 2024. Keep these in sync
// with the investor blueprint if that document's figures are ever revised.
export const MARKET_CONTEXT = {
  regulatedMembers: '7.39M',
  regulatedAssets: 'KSh 1.07T',
  regulatedSaccos: '355+',
  sourceLabel: 'SASRA, 2024',
}

// One place for every way to reach SaccoSphere. Set these on Vercel once
// the role mailboxes (e.g. hello@ / sales@) and a phone line exist; until
// then everything falls back to the address that works today.
const env = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined)
const DEFAULT_EMAIL = 'anthony@saccosphere.co.ke'
export const CONTACT = {
  email: env(process.env.NEXT_PUBLIC_CONTACT_EMAIL) ?? DEFAULT_EMAIL,
  salesEmail: env(process.env.NEXT_PUBLIC_SALES_EMAIL) ?? env(process.env.NEXT_PUBLIC_CONTACT_EMAIL) ?? DEFAULT_EMAIL,
  privacyEmail: env(process.env.NEXT_PUBLIC_PRIVACY_EMAIL) ?? env(process.env.NEXT_PUBLIC_CONTACT_EMAIL) ?? DEFAULT_EMAIL,
  /** Company line. NEXT_PUBLIC_CONTACT_PHONE overrides it. */
  phone: env(process.env.NEXT_PUBLIC_CONTACT_PHONE) ?? '+254 712 526 489',
  /** WhatsApp number in international format without "+", e.g. "254700000000". */
  whatsapp: env(process.env.NEXT_PUBLIC_CONTACT_WHATSAPP),
}

export const mailto = (to: string, subject?: string) =>
  `mailto:${to}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`

// Mirrors accounts.models.Sacco.Sector exactly — these are real filter
// values the backend's ?sector= query param matches against.
export const SECTORS = [
  { value: 'EDUCATION', label: 'Education' },
  { value: 'HEALTHCARE', label: 'Healthcare' },
  { value: 'AGRICULTURE', label: 'Agriculture' },
  { value: 'TRANSPORT', label: 'Transport' },
  { value: 'GOVERNMENT', label: 'Government' },
  { value: 'TECHNOLOGY', label: 'Technology' },
  { value: 'FINANCE', label: 'Finance' },
  { value: 'RETAIL', label: 'Retail' },
  { value: 'OTHER', label: 'Other' },
] as const

// The backend's sector packs (agriculture/, education/, transport/ …):
// extra tools a SACCO switches on for the way its members earn.
export const SECTOR_PACKS = [
  { name: 'Farmers and agriculture', body: 'Produce deliveries, buyer payments and advances against the next harvest.' },
  { name: 'Teachers and education', body: 'School-fee loans planned around the school term, and bursary funds.' },
  { name: 'Transport and boda boda', body: 'Vehicle and rider records, crews, routes, daily levies and licence reminders.' },
  { name: 'Health workers', body: 'Fast emergency loans, and loans for professional training.' },
  { name: 'Civil servants', body: 'Government employer, duty-station and pension records for each member.' },
  { name: 'Traders and markets', body: 'Field agents who collect daily savings, table-banking groups and group-backed stock loans.' },
  { name: 'Technology workers', body: 'Loans for laptops and work devices, and checks for members who work remotely.' },
] as const

export const ONBOARDING_STEPS = [
  {
    step: '01',
    title: 'Talk to us',
    body: 'Tell us how many members you have, your sector and your SASRA status. One call tells us both whether we fit.',
  },
  {
    step: '02',
    title: 'Bring your records',
    body: 'We move your members, savings, loans and guarantors from spreadsheets or your current system.',
  },
  {
    step: '03',
    title: 'Set it up your way',
    body: 'We set up your loan products, savings types, approval limits and M-Pesa Paybill to match your by-laws.',
  },
  {
    step: '04',
    title: 'Train and go live',
    body: 'Your staff learn the admin portal, your members get the app, and you choose the go-live date.',
  },
] as const

export const SACCO_FAQ = [
  {
    q: 'Does SaccoSphere hold our members’ money?',
    a: 'No. Members pay from M-Pesa straight into your SACCO’s own Paybill, and loans are paid from your SACCO’s own M-Pesa account to the member. SaccoSphere keeps the records, never the money.',
  },
  {
    q: 'Can we move from our current system?',
    a: 'Yes. As part of setup we bring over your members, savings, loans, guarantors and dividend history, from spreadsheets or your current system.',
  },
  {
    q: 'Does it work if we don’t take deposits?',
    a: 'Yes. SaccoSphere works for SACCOs licensed to take deposits, SACCOs that are not, and SACCOs registered only with the Commissioner for Cooperatives. Features for withdrawable savings switch on only for SACCOs licensed to offer them.',
  },
  {
    q: 'Is AI included in our package?',
    a: isLive('adminAi')
      ? 'Your members’ AI assistant is free for them. AI on your admin dashboards, which reads documents, explains reports and analyses your data, is an optional paid add-on, priced before you switch it on.'
      : 'Your members’ AI assistant is free for them. AI for your admin dashboards, which will read documents and explain reports, is coming soon as an optional paid add-on, priced before you switch it on.',
  },
  {
    q: 'How long does setup take?',
    a: 'A single-branch SACCO with clean records is usually live in two to four weeks. Larger SACCOs with several branches take longer, and we agree the timeline on the first call.',
  },
] as const

export const MEMBER_FAQ = [
  {
    q: 'Is my money safe?',
    a: 'SaccoSphere never holds your money. It moves straight between your M-Pesa and your SACCO’s Paybill. We keep the records, the way your SACCO’s office would.',
  },
  {
    q: 'Can I see more than one SACCO in the app?',
    a: 'Yes. If you belong to more than one SACCO on SaccoSphere, you see your savings, loans and dividends from all of them in one place.',
  },
  {
    q: 'My SACCO isn’t on SaccoSphere. What can I do?',
    a: 'Share our For SACCOs page with your SACCO’s board. Joining usually takes two to four weeks.',
  },
  {
    q: 'Do I need a smartphone?',
    a: 'The app needs a smartphone. On any phone, you can pay into your SACCO through its Paybill from the M-Pesa menu, and use its USSD service where your SACCO offers one.',
  },
  {
    q: 'Will I pay any fees?',
    a: 'The app is free. A small fee may apply when you pay or receive money through it, and you always see the exact amount before you confirm.',
  },
  {
    q: 'Is the AI assistant free?',
    a: 'Yes. Asking the AI assistant about your savings, loans and dividends costs you nothing. Later we plan to add optional paid AI plans for deeper analysis of your money; the basic assistant will stay free.',
  },
] as const

// Where "Open the member app" points. Override with NEXT_PUBLIC_MEMBER_APP_URL
// once the app-store listings or a custom domain are live.
export const MEMBER_APP_URL =
  process.env.NEXT_PUBLIC_MEMBER_APP_URL ?? 'https://saccosphere-platform-member-app.vercel.app'
