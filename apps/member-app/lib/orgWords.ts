import { defaultTerms } from '@saccosphere/schemas'

type Terms = typeof defaultTerms

/** Put an organisation's own word in text written for SACCOs: "This SACCO"
 *  becomes "This credit union" for a credit union, and a microfinance's
 *  "member" becomes "client". Text for a SACCO comes back unchanged. */
export function forOrg(text: string, terms: Terms | null | undefined): string {
  const t = terms ?? defaultTerms
  if (t.organisation === defaultTerms.organisation && t.member === defaultTerms.member) return text
  const start = (word: string, at: number) => (at === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word)
  let out = text
    .replace(/\bSACCOs\b/g, (_m, at: number) => start(t.organisations, at))
    .replace(/\bSACCO\b/g, (_m, at: number) => start(t.organisation, at))
  if (t.member !== defaultTerms.member) {
    out = out
      .replace(/\bmembers\b/g, t.members).replace(/\bMembers\b/g, start(t.members, 0))
      .replace(/\bmember\b/g, t.member).replace(/\bMember\b/g, start(t.member, 0))
  }
  return out
}
