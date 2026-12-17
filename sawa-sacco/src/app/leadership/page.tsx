import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { PersonCard } from "@/components/PersonCard";
import { leadership } from "@/lib/people";

export const metadata: Metadata = {
  title: "Leadership",
  description: "Meet the board of directors and supervisory committees that lead Sawa Sacco and Sawa Housing.",
};

export default function Leadership() {
  return (
    <>
      <PageHero title="The people members have trusted to lead" lead="Sawa is run by directors and committees elected from among its members." />
      <div className="wrap divide-y divide-line">
        {leadership.map((group, gi) => {
          const [first, ...rest] = group.people;
          const featureFirst = gi === 0;
          return (
            <section key={group.id} id={group.id} className="scroll-mt-24 py-16">
              <h2 className="h-section text-maroon">{group.title}</h2>
              <p className="mt-2 max-w-2xl text-muted">{group.blurb}</p>
              {featureFirst ? (
                <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_2.2fr]">
                  <div className="max-w-xs"><PersonCard person={first} large /></div>
                  <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3">
                    {rest.map((p) => <PersonCard key={p.slug + p.role} person={p} />)}
                  </div>
                </div>
              ) : (
                <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
                  {group.people.map((p) => <PersonCard key={p.slug + p.role} person={p} />)}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
