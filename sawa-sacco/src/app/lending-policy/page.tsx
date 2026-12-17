import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import { PageHero } from "@/components/PageHero";
import { CtaBand } from "@/components/CtaBand";
import { lendingPolicy } from "@/lib/policy";

export const metadata: Metadata = {
  title: "Lending policy",
  description: "Who can borrow from Sawa Sacco, how much, how repayment works and how guarantors are used.",
};

export default function LendingPolicy() {
  return (
    <>
      <PageHero title="Lending policy in plain language" lead="The rules behind every Sawa loan, set out so you know what to expect before you apply." />
      <div className="wrap grid gap-12 py-16 lg:grid-cols-[16rem_1fr]">
        <nav aria-label="On this page" className="hidden lg:block">
          <ul className="sticky top-28 space-y-1 border-l-2 border-line">
            {lendingPolicy.map((s) => (
              <li key={s.id}><a href={`#${s.id}`} className="-ml-0.5 block border-l-2 border-transparent py-1.5 pl-4 text-[0.95rem] text-muted hover:border-sawa hover:text-sawa-dark">{s.title}</a></li>
            ))}
          </ul>
        </nav>

        <div className="space-y-4">
          {lendingPolicy.map((s, i) => (
            <details key={s.id} id={s.id} open={i < 2} className="group scroll-mt-28 rounded-2xl border border-line bg-white open:shadow-sm">
              <summary className="flex cursor-pointer items-center justify-between gap-4 p-6">
                <span>
                  <span className="block font-display text-xl text-maroon">{s.title}</span>
                  <span className="block text-[0.95rem] text-muted">{s.summary}</span>
                </span>
                <ChevronDown className="shrink-0 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <ul className="space-y-3 border-t border-line px-6 py-5">
                {s.items.map((item) => (
                  <li key={item} className="flex gap-3"><span className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-sawa" aria-hidden />{item}</li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </div>
      <CtaBand title="Questions about the rules?" text="Call or visit the office and we will explain how the policy applies to you." />
    </>
  );
}
