"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { LogoMark } from "./Logo";
import { nav } from "@/lib/site";

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className="wrap flex h-[4.5rem] items-center justify-between gap-6">
        <Link href="/" className="flex items-center gap-3" aria-label="Sawa Sacco home">
          <LogoMark size={44} />
          <span className="leading-tight">
            <span className="block font-display text-xl text-maroon">Sawa Sacco</span>
            <span className="hidden text-[0.78rem] text-muted sm:block">Savings and Credit Co-operative</span>
          </span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`rounded-full px-3.5 py-2 text-[0.95rem] font-semibold transition-colors ${
                isActive(item.href) ? "bg-blush text-sawa-dark" : "text-ink hover:bg-paper"
              }`}
            >
              {item.label}
            </Link>
          ))}
          <Link href="/membership" className="btn btn-primary ml-3 !min-h-0 !px-5 !py-2.5">
            Join Sawa
          </Link>
        </nav>

        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-full border border-line lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className="border-t border-line bg-white lg:hidden">
          <div className="wrap flex flex-col py-3">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={`border-b border-line py-3.5 text-lg font-semibold ${isActive(item.href) ? "text-sawa-dark" : ""}`}
              >
                {item.label}
              </Link>
            ))}
            <Link href="/membership" className="btn btn-primary my-4">Join Sawa</Link>
          </div>
        </nav>
      )}
    </header>
  );
}
