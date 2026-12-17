import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { CtaBand } from "@/components/CtaBand";
import { memberCompanies, site } from "@/lib/site";
import { kes } from "@/lib/format";

export const metadata: Metadata = {
  title: "About us",
  description: "The story, mission and objectives of Sawa Savings and Credit Co-operative Society, a member-owned Sacco in Nairobi since 1983.",
};

const timeline = [
  { year: "June 1983", text: "Sawa is registered with 62 members, all drawn from ICEA staff. Deposits stand at about KSh 50,000." },
  { year: "Over the years", text: "Membership opens to related companies under First Chartered Securities Limited, and to former FCS Group employees." },
  { year: "31 December 2021", text: `The Sacco has 458 members and deposits of ${kes(304897995)}.` },
];

const objectives = [
  {
    title: "Serve members well",
    items: [
      "Offer complementary savings and credit services for providence and production, and other financial products as members need them.",
      "Satisfy members' needs effectively and efficiently.",
      "Actively enhance the granting of loans to members.",
    ],
  },
  {
    title: "Keep savings safe",
    items: [
      "Ensure the safety and soundness of members' funds through a risk management programme or appropriate insurance cover.",
      "Perform the functions and use the powers designated for savings and credit Co-operative Societies under the law, for the benefit of members.",
    ],
  },
  {
    title: "Help members grow",
    items: [
      "Educate members continuously on the proper use of credit.",
      "Give every member a platform to improve their economic and social conditions.",
      "Promote the welfare and economic interest of members.",
    ],
  },
  {
    title: "Be fair and efficient",
    items: [
      "Create a source of funds at a fair, affordable and reasonable rate of interest.",
      "Provide an investment opportunity.",
      "Be the most efficient Co-operative in our sector.",
    ],
  },
];

export default function About() {
  return (
    <>
      <PageHero title="A Sacco owned by the people who use it" lead="Sawa helps members build savings and borrow from each other at a fair rate. It has done this since 1983." />

      <section className="wrap grid gap-12 py-20 lg:grid-cols-[1.2fr_1fr]">
        <div className="prose-sawa text-lg">
          <h2 className="h-section text-maroon">What Sawa is</h2>
          <p className="mt-5">
            Sawa Savings and Credit Society is a co-operative society established under the {site.registeredUnder}. It exists to promote thrift among members.
          </p>
          <p>
            Members save together, and those savings become a source of funds from which loans can be made to members exclusively, for provident and productive purposes, at a fair and reasonable rate of interest.
          </p>
          <p>
            It is a member-based society. That means members use and control their own money for their mutual benefit.
          </p>
        </div>
        <aside className="rounded-3xl bg-blush p-8">
          <h2 className="h-card text-maroon">Our key task</h2>
          <p className="mt-3 text-muted">
            To promote the welfare and economic interest of members by improving their economic and socio-cultural aspirations, particularly people with limited resources and opportunities, and to encourage their spirit of initiative.
          </p>
        </aside>
      </section>

      <section className="bg-maroon text-white">
        <div className="wrap py-16">
          <h2 className="font-display text-sm text-gold">Our mission</h2>
          <blockquote className="mt-4 max-w-4xl font-display text-2xl leading-snug md:text-3xl">
            To promote thrift among members by giving them the opportunity to accumulate savings, creating a source of funds from which loans can be made to them, at a fair and reasonable rate of interest.
          </blockquote>
        </div>
      </section>

      <section className="wrap py-20">
        <h2 className="h-section max-w-xl text-maroon">How we have grown</h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {timeline.map((t) => (
            <li key={t.year} className="border-t-4 border-sawa pt-5">
              <p className="font-display text-2xl text-maroon">{t.year}</p>
              <p className="mt-2 text-muted">{t.text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-14">
          <h3 className="h-card text-maroon">Member companies</h3>
          <p className="mt-2 max-w-2xl text-muted">Membership is drawn from the FCS Group and related companies, including:</p>
          <ul className="mt-5 flex flex-wrap gap-3">
            {memberCompanies.map((c) => (
              <li key={c} className="rounded-full border border-line bg-white px-4 py-2 font-semibold">{c}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-paper">
        <div className="wrap py-20">
          <h2 className="h-section max-w-xl text-maroon">What we set out to do</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {objectives.map((o) => (
              <div key={o.title} className="rounded-3xl border border-line bg-white p-7">
                <h3 className="h-card text-maroon">{o.title}</h3>
                <ul className="mt-4 space-y-3 text-muted">
                  {o.items.map((i) => (
                    <li key={i} className="flex gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sawa" aria-hidden />{i}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
