export type Doc = { title: string; file: string; year: number; kind: "Notice" | "Minutes" | "Report" | "Accounts" | "Programme" };

/** Drop the matching file into /public/documents and the Download button appears automatically. */
export const documents: Doc[] = [
  { title: "AGM 2025 invitation", file: "agm-2025-invitation.pdf", year: 2025, kind: "Notice" },
  { title: "Sawa Sacco 2025 AGM minutes", file: "agm-2025-minutes.pdf", year: 2025, kind: "Minutes" },
  { title: "2025 financial statement", file: "financial-statement-2025.pdf", year: 2025, kind: "Accounts" },
  { title: "Audited accounts 2025", file: "audited-accounts-2025.pdf", year: 2025, kind: "Accounts" },
  { title: "Supervisory Committee report 2024", file: "supervisory-report-2024.pdf", year: 2025, kind: "Report" },
  { title: "AGM 2022 invitation", file: "agm-2022-invitation.pdf", year: 2022, kind: "Notice" },
  { title: "AGM 2022 programme of events", file: "agm-2022-programme.pdf", year: 2022, kind: "Programme" },
  { title: "Sawa Sacco 2021 AGM minutes", file: "agm-2021-minutes.pdf", year: 2021, kind: "Minutes" },
  { title: "Audited accounts 2021", file: "audited-accounts-2021.pdf", year: 2021, kind: "Accounts" },
  { title: "Supervisory Committee report 2021", file: "supervisory-report-2021.pdf", year: 2021, kind: "Report" },
];

export type FormDoc = { title: string; file: string; note: string; group: "Membership" | "Loans and savings" | "Other" };

export const forms: FormDoc[] = [
  { title: "Membership application form", file: "sawa-application-form.doc", note: "Complete with the beneficiary declaration form.", group: "Membership" },
  { title: "Beneficiaries declaration form", file: "beneficiaries-declaration-form.doc", note: "Names the people who receive your savings.", group: "Membership" },
  { title: "Bank details form", file: "sawa-bank-details-form.doc", note: "Where your payouts should be sent.", group: "Membership" },
  { title: "Normal loan form", file: "sawa-normal-loan-form.doc", note: "Development loans.", group: "Loans and savings" },
  { title: "Quick Cash (SQCS) loan form", file: "sawa-quick-cash-loan-form.doc", note: "Instant loans of up to KSh 10,000.", group: "Loans and savings" },
  { title: "Special project loan form", file: "sawa-special-project-loan-form.doc", note: "Household equipment and land.", group: "Loans and savings" },
  { title: "Withdrawable savings plan application", file: "sawa-withdrawable-savings-plan-form.doc", note: "Apply for the withdrawable savings plan.", group: "Loans and savings" },
  { title: "Variation form", file: "variation-form.doc", note: "Change your standing details.", group: "Loans and savings" },
  { title: "Credit life proposal form", file: "credit-life-proposal-form.doc", note: "Cover for your loan.", group: "Other" },
  { title: "Sawa Housing brochure", file: "sawa-housing-brochure.doc", note: "About Sawa Housing.", group: "Other" },
  { title: "Sawa Housing membership application", file: "sawa-housing-membership-form.doc", note: "Join Sawa Housing.", group: "Other" },
];
