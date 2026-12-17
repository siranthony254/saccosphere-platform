import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { PageHero } from "@/components/PageHero";
import { DocRow } from "@/components/DocRow";
import { documents } from "@/lib/documents";

export const metadata: Metadata = {
  title: "Notices and reports",
  description: "AGM invitations, minutes, audited accounts and supervisory committee reports from Sawa Sacco.",
};

const years = [...new Set(documents.map((d) => d.year))].sort((a, b) => b - a);

export default function Notices() {
  return (
    <>
      <PageHero title="Notices and reports" lead="Everything members need to follow how their Sacco is run, in one place." />
      <div className="wrap grid gap-12 py-16 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-12">
          {years.map((y) => (
            <section key={y}>
              <h2 className="h-section text-maroon">{y === 2025 ? "2025 annual general meeting" : `${y}`}</h2>
              <ul className="mt-4 rounded-3xl border border-line bg-white px-6">
                {documents.filter((d) => d.year === y).map((d) => (
                  <DocRow key={d.file} title={d.title} file={d.file} dir="documents" meta={d.kind} />
                ))}
              </ul>
            </section>
          ))}
        </div>

        <aside className="self-start rounded-3xl bg-blush p-7">
          <h2 className="h-card flex items-center gap-2 text-maroon"><CalendarDays size={22} className="text-sawa" aria-hidden /> Yearly calendar</h2>
          <dl className="mt-5 space-y-5">
            <div>
              <dt className="font-semibold">Annual general meeting</dt>
              <dd className="text-muted">Held once a year. Members receive an invitation and programme beforehand. The 2022 meeting was on Saturday 9 April at the ICEA LION Centre Cafeteria, starting at 9.30 am.</dd>
            </div>
            <div>
              <dt className="font-semibold">Education Day</dt>
              <dd className="text-muted">Held after mid-year on a date set by the committee.</dd>
            </div>
          </dl>
        </aside>
      </div>
    </>
  );
}
