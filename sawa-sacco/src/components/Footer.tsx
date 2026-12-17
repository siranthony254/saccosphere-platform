import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { LogoMark } from "./Logo";
import { nav, site } from "@/lib/site";

export function Footer() {
  return (
    <footer className="bg-maroon-deep text-white">
      <div className="wrap grid gap-12 py-16 md:grid-cols-[1.3fr_1fr_1.4fr]">
        <div>
          <div className="flex items-center gap-3">
            <LogoMark size={48} />
            <span className="font-display text-2xl">Sawa Sacco</span>
          </div>
          <p className="mt-5 max-w-sm text-white/75">
            {site.legalName}. Registered under the {site.registeredUnder}. Owned and run by its members since {site.founded}.
          </p>
        </div>

        <div>
          <h2 className="font-display text-lg">Explore</h2>
          <ul className="mt-4 space-y-2.5 text-white/80">
            {[...nav, { href: "/membership", label: "Membership" }, { href: "/downloads", label: "Forms and downloads" }].map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="hover:text-white hover:underline underline-offset-4">{n.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-display text-lg">Visit or call us</h2>
          <ul className="mt-4 space-y-3.5 text-white/85">
            <li className="flex gap-3"><MapPin size={20} className="mt-1 shrink-0 text-gold" aria-hidden />
              <span>{site.address.lines.join(", ")}<br />{site.address.postal}, {site.address.city}</span></li>
            <li className="flex gap-3"><Phone size={20} className="mt-1 shrink-0 text-gold" aria-hidden />
              <span>{site.phones.map((p, i) => (<span key={p.href}>{i > 0 && " / "}<a href={p.href} className="hover:underline">{p.label}</a></span>))}</span></li>
            <li className="flex gap-3"><Mail size={20} className="mt-1 shrink-0 text-gold" aria-hidden />
              <a href={`mailto:${site.email}`} className="break-all hover:underline">{site.email}</a></li>
            <li className="flex gap-3"><Clock size={20} className="mt-1 shrink-0 text-gold" aria-hidden />
              <span>Open {site.hours}</span></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/15">
        <div className="wrap flex flex-col justify-between gap-2 py-5 text-sm text-white/60 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} {site.legalName}. All rights reserved.</p>
          <p>{site.tagline}</p>
        </div>
      </div>
    </footer>
  );
}
