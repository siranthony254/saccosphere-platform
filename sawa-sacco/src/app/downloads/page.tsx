import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { DocRow } from "@/components/DocRow";
import { forms } from "@/lib/documents";

export const metadata: Metadata = {
  title: "Forms and downloads",
  description: "Download Sawa Sacco membership, loan and savings forms.",
};

const groups = ["Membership", "Loans and savings", "Other"] as const;

export default function Downloads() {
  return (
    <>
      <PageHero title="Forms and downloads" lead="Download, complete and bring your forms to the office. Not sure which one you need? Call us." />
      <div className="wrap max-w-4xl space-y-12 py-16">
        {groups.map((g) => (
          <section key={g}>
            <h2 className="h-section text-maroon">{g}</h2>
            <ul className="mt-4 rounded-3xl border border-line bg-white px-6">
              {forms.filter((f) => f.group === g).map((f) => (
                <DocRow key={f.file} title={f.title} file={f.file} dir="forms" note={f.note} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
