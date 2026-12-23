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
