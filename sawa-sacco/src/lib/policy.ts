export type PolicySection = { id: string; title: string; summary: string; items: string[] };

export const lendingPolicy: PolicySection[] = [
  {
    id: "who-can-borrow",
    title: "Who can borrow",
    summary: "The conditions every borrower meets before applying.",
    items: [
      "You have completed at least six months of membership.",
      "You keep up a monthly deposit contribution of at least KSh 6,000, and no member may hold more than 5% of the Sacco's assets.",
      "After six continuous months of contributions you can borrow up to three times your total deposits, subject to availability of funds.",
      "You keep a deposit equal to 10% of the loan you apply for, with a minimum of KSh 6,000.",
      "A lump sum deposited to obtain a loan must stay in the Sacco for at least six months before it counts.",
      "A member who withdraws and later rejoins is treated as a new member for lending.",
      "No one may belong to more than one savings and credit Sacco at a time. If you leave the common bond through transfer or retirement, you can stay with Sawa or transfer your shares to the Sacco of your new employer.",
    ],
  },
  {
    id: "how-much",
    title: "How much you can borrow",
    summary: "Your limit depends on your deposits and your salary.",
    items: [
      "The most you can borrow is three times your deposits.",
      "Total monthly deductions, including savings, loan repayment and interest, may not exceed two thirds of your gross monthly salary. If they would, the loan is reduced to fit.",
      "Gross salary includes house allowance. An owner-occupier's house allowance counts only with written advice from the employer, and only to the extent it exceeds any monthly mortgage instalment.",
      "Income from other sources is not counted when judging your ability to repay at the time the loan is granted.",
      "No single loan may exceed 5% of the Society's share capital and reserves, or run longer than 60 months.",
      "You can always repay early, in whole or in part, before the loan matures.",
    ],
  },
  {
    id: "repayment",
    title: "Repayment",
    summary: "How and when you repay.",
    items: [
      "There is no grace period. Deductions start no later than the month after the loan is paid to you.",
      "The Management Committee decides the repayment period, which never exceeds 60 months.",
      "You may repay from any source, not only your salary.",
      "Repayment terms show principal and interest separately.",
    ],
  },
  {
    id: "guarantors",
    title: "Guarantors",
    summary: "Every loan is fully secured by guarantors.",
    items: [
      "All loans must be fully secured by guarantors.",
      "Members of the Management and Supervisory Committees may not guarantee each other or other members of the Sacco.",
      "A guarantor's obligation ends when new guarantors are accepted by the Society, or when the loans they guaranteed fall to or below the member's shares.",
      "The Society keeps a record of every guarantor in each member's file, and a guarantors' register.",
      "Deposits pledged as security for another member's loan cannot be used to offset your own outstanding loan unless you provide alternative security for the other loan.",
    ],
  },
  {
    id: "moving-and-leaving",
    title: "Joining from another Sacco, and leaving",
    summary: "Rules for transfers and withdrawals.",
    items: [
      "New applicants provide written proof from their previous employer and the board of their previous society that they have no outstanding liability and are no longer members.",
      "If you join Sawa and ask your former society to transfer your shares, you are exempt from the six-month rule once the shares arrive. Clear any loans with your old society first. The former society transfers your shares directly to the Society of your new employer.",
      "You cannot withdraw part of your shares, or offset part of them against an outstanding loan, unless you cease to be a member.",
      "After you clear a development loan through a bulk repayment, wait at least three months before qualifying for another loan in the same category.",
    ],
  },
  {
    id: "cash-reserve",
    title: "How the Sacco protects your savings",
    summary: "A reserve that keeps cash available.",
    items: [
      "The Society keeps a cash reserve of 10% of total members' savings.",
      "At least half of that reserve sits in a deposit account and is not available for lending. It is updated monthly to improve the Society's cash flow.",
    ],
  },
  {
    id: "offences",
    title: "Offences under the policy",
    summary: "Honesty is a condition of every application.",
    items: [
      "It is an offence for an applicant or a Society employee to give false information about shares, loans or guarantees that is likely to mislead the approving committee.",
    ],
  },
];
