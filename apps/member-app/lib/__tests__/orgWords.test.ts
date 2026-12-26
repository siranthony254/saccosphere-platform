import { forOrg } from '../orgWords'

const union = { organisation: 'credit union', organisations: 'credit unions', member: 'member', members: 'members' }
const lender = { organisation: 'lender', organisations: 'lenders', member: 'client', members: 'clients' }

describe('forOrg', () => {
  it('leaves SACCO text alone', () => {
    expect(forOrg("This SACCO's float is low.", undefined)).toBe("This SACCO's float is low.")
  })
  it('names a credit union in its own words, capitalised at the start', () => {
    expect(forOrg("This SACCO's float is low; contact your SACCO.", union)).toBe("This credit union's float is low; contact your credit union.")
    expect(forOrg('SACCO Assistant', union)).toBe('Credit union Assistant')
    expect(forOrg('Across all your SACCOs', union)).toBe('Across all your credit unions')
  })
  it('calls microfinance members clients', () => {
    expect(forOrg('Members of this SACCO', lender)).toBe('Clients of this lender')
  })
})
