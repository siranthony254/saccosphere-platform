import { featureState, type CapabilityExtras } from '@saccosphere/schemas'

const pageFeatures: Record<string, string> = {
  '/dividends': 'DIVIDENDS', '/governance': 'GOVERNANCE', '/checkoff': 'CHECKOFF',
  '/loans': 'LOANS', '/collections': 'LOANS', '/insider-lending': 'LOANS', '/disbursements': 'LOANS',
  '/external-guarantors': 'GUARANTORS', '/exits': 'MEMBER_EXIT', '/dormancy': 'SAVINGS',
  '/reports/sasra': 'SASRA_RETURNS',
}

export function pageEnabled(data: CapabilityExtras | undefined, path: string) {
  const key = path.toLowerCase().replace(/\/+$/, '')
  const code = pageFeatures[key] ?? pageFeatures['/' + key.split('/')[1]]
  return !code || featureState(data, code).enabled
}
