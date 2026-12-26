// Fictional snapshot. All amounts are in whole Kenyan shillings.
export const institution = 'Horizon Cooperative'
export const kes = (amount: number) => 'KES ' + amount.toLocaleString('en-KE')
export const branches = [
  ['Nairobi', 68200000], ['Mombasa', 45600000], ['Nakuru', 34800000],
  ['Kisumu', 24100000], ['Eldoret', 13700000],
] as const
export const savings = branches.reduce((sum, [, total]) => sum + total, 0)
export const months = ['Jan','Feb','Mar','Apr','May','Jun']
export const balances = [132400000,149500000,151300000,168900000,172600000,savings]
export const portfolio = [
  ['Performing', 105000000, '#6D27DA'], ['Watch', 12124000, '#8078c7'],
  ['Substandard', 4984000, '#E99A36'], ['Doubtful', 1869000, '#bd5334'], ['Loss', 623000, '#93223b'],
] as const
export const outstanding = portfolio.reduce((s,[,n])=>s+n,0)
export const nplRatio = portfolio.slice(2).reduce((s,[,n])=>s+n,0) / outstanding * 100
export const accounts = [
  { id:'H001', name:'Amani Wanjiru', bosa:62000, fosa:23400, loan:36000 },
  { id:'H002', name:'Imani Otieno', bosa:90000, fosa:15900, loan:0 },
  { id:'H003', name:'Alex Kiptoo', bosa:46500, fosa:28000, loan:12200 },
  { id:'H004', name:'Zuri Kamau', bosa:120000, fosa:5900, loan:0 }
]
export const loan = { applicant:accounts[1], amount:50000, term:12, ref:'LN-024' }
export const deposit = 5000
export const metrics = {
  total_members:4820, total_savings_kes:savings, active_loans_count:1284,
  active_loans_kes:outstanding, default_rate_pct:2.1
}

// One member's memberships across the four kinds of organisation the platform
// serves. Fictional names; amounts in whole Kenyan shillings.
export const memberships = [
  { name: institution, type: 'SACCO', initials: 'HC', color: '#262C5E', savings: 85400, shares: 10000, loan: 36000, number: 'H001' },
  { name: 'Mwangaza Credit Union', type: 'Credit union', initials: 'MC', color: '#0F766E', savings: 42300, shares: 5000, loan: 0, number: 'MCU-2210' },
  { name: 'Mlima Dairy Cooperative', type: 'Cooperative', initials: 'MD', color: '#B45309', savings: 18900, shares: 2500, loan: 8000, number: 'MD-0457' },
  { name: 'Jaza Microfinance', type: 'Microfinance', initials: 'JM', color: '#7C3AED', savings: 0, shares: 0, loan: 15000, number: 'JZ-9031' },
] as const
export const portfolioTotal = memberships.reduce((s, m) => s + m.savings + m.shares, 0)
export const portfolioLoans = memberships.reduce((s, m) => s + m.loan, 0)
export const explore = [
  { name: 'Pwani Fishers SACCO', type: 'SACCO', sector: 'Fishing', county: 'Kilifi', members: 2140, rate: 12 },
  { name: 'Mwangaza Credit Union', type: 'Credit union', sector: 'Community', county: 'Nyeri', members: 3610, rate: 11 },
  { name: 'Mlima Dairy Cooperative', type: 'Cooperative', sector: 'Dairy', county: 'Nyandarua', members: 980, rate: 10 },
  { name: 'Jaza Microfinance', type: 'Microfinance', sector: 'Small business', county: 'Nairobi', members: 5420, rate: 18 },
] as const
export const organisationKinds = ['SACCOs', 'Credit unions', 'Cooperatives', 'Microfinance'] as const
