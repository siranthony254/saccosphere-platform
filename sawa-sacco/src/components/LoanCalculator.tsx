"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { digitsOnly, kes, monthlyInstalment } from "@/lib/format";

const RATE = 0.01; // 1% per month on a reducing balance
const MULTIPLE = 3; // borrowing limit: three times deposits

const loanTypes = [
  { id: "development", label: "Development", min: 6, max: 48, href: "/products/development-loan" },
  { id: "education", label: "Education", min: 3, max: 12, href: "/products/education-loan" },
  { id: "emergency", label: "Emergency", min: 3, max: 12, href: "/products/emergency-loan" },
  { id: "land", label: "Land", min: 6, max: 36, href: "/products/special-projects" },
] as const;

export function LoanCalculator() {
  const uid = useId();
  const [typeId, setTypeId] = useState<(typeof loanTypes)[number]["id"]>("development");
  const [deposits, setDeposits] = useState("600000");
  const [amount, setAmount] = useState(1000000);
  const [months, setMonths] = useState(36);
  const [salary, setSalary] = useState("");

  const type = loanTypes.find((t) => t.id === typeId)!;
  const depositValue = digitsOnly(deposits);
  const cap = depositValue * MULTIPLE;
  const minAmount = Math.min(5000, cap);
  const loan = cap === 0 ? 0 : Math.min(Math.max(amount, minAmount), cap);
  const term = Math.min(Math.max(months, type.min), type.max);

  const calc = useMemo(() => {
    const instalment = monthlyInstalment(loan, RATE, term);
    const total = instalment * term;
    return { instalment, total, interest: total - loan };
  }, [loan, term]);

  const salaryValue = digitsOnly(salary);
  const ceiling = (salaryValue * 2) / 3;
  const overCeiling = salaryValue > 0 && calc.instalment > ceiling;
  const interestShare = calc.total > 0 ? (calc.interest / calc.total) * 100 : 0;

  return (
    <div className="rounded-3xl bg-white p-6 text-ink shadow-[0_30px_60px_-20px_rgb(0_0_0/0.55)] sm:p-8" aria-labelledby={`${uid}-title`}>
      <h2 id={`${uid}-title`} className="font-display text-2xl text-maroon">What could I borrow?</h2>
      <p className="mt-1 text-[0.95rem] text-muted">A quick estimate at 1% a month on a reducing balance.</p>

      <fieldset className="mt-5">
        <legend className="mb-2 text-sm font-semibold">Loan type</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {loanTypes.map((t) => (
            <label key={t.id} className="cursor-pointer">
              <input
                type="radio"
                name={`${uid}-type`}
                value={t.id}
                checked={typeId === t.id}
                onChange={() => { setTypeId(t.id); setMonths((m) => Math.min(Math.max(m, t.min), t.max)); }}
                className="peer sr-only"
              />
              <span className="block rounded-xl border-[1.5px] border-line px-2 py-2 text-center text-sm font-semibold transition-colors peer-checked:border-sawa peer-checked:bg-blush peer-checked:text-sawa-dark peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-gold">
                {t.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-5">
        <label htmlFor={`${uid}-dep`} className="text-sm font-semibold">Your total deposits (KSh)</label>
        <input
          id={`${uid}-dep`} className="field mt-1.5" inputMode="numeric" autoComplete="off"
          value={depositValue ? depositValue.toLocaleString("en-US") : ""}
          onChange={(e) => setDeposits(e.target.value)} placeholder="e.g. 600,000"
        />
        <p className="mt-1.5 text-sm text-muted">
          {cap > 0 ? <>You can borrow up to <strong className="text-ink">{kes(cap)}</strong>, three times your deposits.</> : "Enter your deposits to see your limit."}
        </p>
      </div>

      <div className="mt-5">
        <div className="flex items-baseline justify-between">
          <label htmlFor={`${uid}-amt`} className="text-sm font-semibold">Loan amount</label>
          <span className="font-display text-xl text-maroon">{kes(loan)}</span>
        </div>
        <input
          id={`${uid}-amt`} type="range" className="slider mt-3" disabled={cap === 0}
          min={minAmount} max={Math.max(cap, minAmount + 1)} step={5000} value={loan}
          onChange={(e) => setAmount(Number(e.target.value))}
        />
      </div>

      <div className="mt-5">
        <div className="flex items-baseline justify-between">
          <label htmlFor={`${uid}-term`} className="text-sm font-semibold">Repay over</label>
          <span className="font-display text-xl text-maroon">{term} months</span>
        </div>
        <input
          id={`${uid}-term`} type="range" className="slider mt-3" min={type.min} max={type.max} step={1} value={term}
          onChange={(e) => setMonths(Number(e.target.value))}
        />
        <div className="mt-1 flex justify-between text-xs text-muted"><span>{type.min}</span><span>{type.max} months</span></div>
      </div>

      <div className="mt-6 rounded-2xl bg-maroon p-5 text-white" aria-live="polite">
        <p className="text-sm text-white/70">Estimated monthly repayment</p>
        <p className="font-display text-4xl text-gold sm:text-5xl">{kes(calc.instalment)}</p>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/20" aria-hidden>
          <div className="h-full bg-gold" style={{ width: `${100 - interestShare}%` }} />
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-4 text-sm">
          <div><dt className="text-white/70">Interest over the loan</dt><dd className="text-lg font-semibold">{kes(calc.interest)}</dd></div>
          <div><dt className="text-white/70">Total you repay</dt><dd className="text-lg font-semibold">{kes(calc.total)}</dd></div>
        </dl>
      </div>

      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-semibold text-sawa-dark underline underline-offset-4">Check against my salary</summary>
        <div className="mt-3">
          <label htmlFor={`${uid}-sal`} className="text-sm font-semibold">Gross monthly salary (KSh)</label>
          <input
            id={`${uid}-sal`} className="field mt-1.5" inputMode="numeric" autoComplete="off"
            value={salaryValue ? salaryValue.toLocaleString("en-US") : ""} onChange={(e) => setSalary(e.target.value)} placeholder="e.g. 150,000"
          />
          {salaryValue > 0 && (
            <p className={`mt-2 text-sm ${overCeiling ? "text-sawa-dark" : "text-leaf"}`}>
              Your savings and loan repayment together can take up to {kes(ceiling)} a month, which is two thirds of your gross pay.
              {overCeiling ? " This repayment alone is above that, so the loan would be reduced." : " This repayment fits, before your monthly savings."}
            </p>
          )}
        </div>
      </details>

      <p className="mt-4 text-xs leading-relaxed text-muted">
        An estimate only. The Credit Committee approves every loan, subject to guarantors and availability of funds.{" "}
        <Link href={type.href} className="font-semibold text-sawa-dark underline underline-offset-2">About the {type.label.toLowerCase()} loan</Link>
      </p>
    </div>
  );
}
