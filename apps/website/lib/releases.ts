// Which Batch 5 and Batch 6 features are live, as the website describes them.
//
// The website must never present a feature as working before SACCOs can use
// it. Flip a switch to `true` only after the feature is on for real SACCOs.
// That one change updates every page that mentions it: "Coming soon" labels
// go away, and wording that only makes sense once it works appears.
//
// The number after each switch is its item in the Engineering Handoff plan.

const LIVE = {
  // Batch 5: payments, agreements and billing
  ussdFees: false, // 08
  bankPayouts: false, // 09
  taxOnInvoices: false, // 12
  onlineOffers: false, // 13
  agreements: false, // 14
  agreedSize: false, // 15
  yearlyBilling: false, // 16
  includedUsage: false, // 19
  billSoFar: false, // 24

  // Batch 6: reports, AI and services
  projectWork: false, // 21
  supportPlans: false, // 22
  portfolioIntelligence: false, // 26
  riskIntelligence: false, // 27
  treasuryIntelligence: false, // 28
  memberIntelligence: false, // 29
  institutionalIntelligence: false, // 30
  networkIntelligence: false, // 31: also needs legal approval and signed participation
  adminAi: false, // 33: needs 32 first
}

export type Release = keyof typeof LIVE

export const isLive = (release: Release): boolean => LIVE[release]

/** `item` as a one-item list once `release` is live, otherwise nothing. */
export const whenLive = <T,>(release: Release, ...items: T[]): T[] => (LIVE[release] ? items : [])
