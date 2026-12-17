export type Product = {
  slug: string;
  name: string;
  kind: "Loan" | "Savings";
  short: string; // one line for cards
  keyFact: string; // the number a member scans for
  intro: string;
  facts: { label: string; value: string }[];
  conditions: string[];
  form?: { title: string; file: string };
  related?: string[];
};

export const products: Product[] = [
  {
    slug: "development-loan",
    name: "Development loan",
    kind: "Loan",
    short: "Long-term borrowing for the projects that build your future.",
    keyFact: "Up to 48 months",
    intro:
      "The normal loan for long-term development. Repay over up to four years at one percent a month on a reducing balance, so interest falls as your balance does.",
    facts: [
      { label: "Interest", value: "1% per month, reducing balance" },
      { label: "Repayment", value: "Up to 48 months" },
      { label: "Borrowing limit", value: "Up to 3 times your deposits" },
      { label: "Security", value: "Guarantors" },
    ],
    conditions: [
      "The total of all your outstanding loans must never exceed three times the shares you have contributed.",
      "After you finish repaying a development loan, wait three months before applying for a new one.",
      "The general lending requirements apply, including six months of membership.",
    ],
    form: { title: "Normal loan form", file: "sawa-normal-loan-form.doc" },
    related: ["education-loan", "emergency-loan"],
  },
  {
    slug: "education-loan",
    name: "Education loan",
    kind: "Loan",
    short: "School, college and university fees, paid straight to the institution.",
    keyFact: "100% of annual fees",
    intro:
      "Helps members meet school fees without strain, in Kenya or abroad. Covers schools, colleges, universities and other tertiary training. The money is mainly paid direct to the institution once the right documents are in.",
    facts: [
      { label: "Amount", value: "100% of the annual fees, per the fee structure" },
      { label: "Repayment", value: "Within 12 months" },
      { label: "Rate", value: "The Sacco's existing loan rate" },
      { label: "Security", value: "Guarantors, as for development loans" },
    ],
    conditions: [
      "Clear any outstanding school fees loan before a new one is granted.",
      "Provide the relevant documents, including your most recent payslip.",
      "Plan ahead: spreading fees across the year keeps repayment comfortable.",
    ],
    related: ["development-loan", "emergency-loan"],
  },
  {
    slug: "emergency-loan",
    name: "Emergency loan",
    kind: "Loan",
    short: "Quick help for accidents, hospital bills, court fines and the unexpected.",
    keyFact: "1% per month",
    intro:
      "For situations beyond your control, such as accidents, hospital bills and court fines. Once you qualify, you can take an emergency loan at any time.",
    facts: [
      { label: "Interest", value: "1% per month, reducing balance" },
      { label: "Repayment", value: "Within 12 months" },
      { label: "Borrowing limit", value: "Total loans within 3 times your deposits" },
      { label: "Timing", value: "Granted within a reasonable time, subject to funds" },
    ],
    conditions: [
      "Provide the documents that support your emergency.",
      "Your emergency loan counts towards your overall limit of three times your deposits.",
    ],
    related: ["quick-cash", "development-loan"],
  },
  {
    slug: "quick-cash",
    name: "Sawa Quick Cash (SQCS)",
    kind: "Loan",
    short: "Instant loans of up to KSh 10,000 for immediate needs.",
    keyFact: "Up to KSh 10,000",
    intro:
      "Sawa Quick Cash is the Sacco's instant credit facility, built for your most immediate needs. Apply for up to KSh 10,000, subject to review by the Management Committee.",
    facts: [
      { label: "Amount", value: "Up to KSh 10,000" },
      { label: "Approval", value: "Reviewed by the Management Committee" },
    ],
    conditions: ["Use the Quick Cash loan form and submit it at the Sacco office."],
    form: { title: "Quick Cash (SQCS) loan form", file: "sawa-quick-cash-loan-form.doc" },
    related: ["emergency-loan"],
  },
  {
    slug: "holiday-savings",
    name: "Christmas and holiday savings",
    kind: "Savings",
    short: "Set money aside through the year so the holidays are covered.",
    keyFact: "From KSh 1,000 a month",
    intro:
      "A voluntary scheme for members who want to save towards Christmas and other special holidays. You save from January to November and withdraw in June or December.",
    facts: [
      { label: "Membership", value: "Voluntary" },
      { label: "Minimum saving", value: "KSh 1,000 per month" },
      { label: "Saving period", value: "11 months, January to November" },
      { label: "Withdrawals", value: "June and December only" },
    ],
    conditions: [
      "Members who save through to November earn a small amount of interest, set by the Management Committee.",
      "Refunds are made only in June and December.",
    ],
    related: ["development-loan"],
  },
  {
    slug: "special-projects",
    name: "Special projects",
    kind: "Loan",
    short: "Household equipment, building materials and plots, on shorter terms.",
    keyFact: "Land over 36 months",
    intro:
      "Special loans to help members acquire household equipment, building materials and land over shorter periods than a development loan.",
    facts: [
      { label: "Household and domestic equipment", value: "6-month term; the Credit Committee sets the maximum, subject to funds" },
      { label: "Land", value: "36 months at 1% per month, reducing balance" },
      { label: "Security (land)", value: "Guarantors, as for development loans" },
    ],
    conditions: [
      "Household and domestic equipment covers electronics, household items, building materials and plots.",
      "Land loans help members acquire plots for commercial or residential property. Only members who qualify are granted the loan, and qualifying members ballot for plot allocations.",
      "If the Sacco has to outsource the finance, the land loan interest rate may vary.",
      "Qualification is subject to terms prescribed by the Management Committee.",
    ],
    form: { title: "Special project loan form", file: "sawa-special-project-loan-form.doc" },
    related: ["development-loan"],
  },
];

export const getProduct = (slug: string) => products.find((p) => p.slug === slug);
