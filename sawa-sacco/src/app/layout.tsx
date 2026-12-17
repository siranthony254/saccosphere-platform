import type { Metadata, Viewport } from "next";
import "@fontsource/young-serif/400.css";
import "@fontsource-variable/figtree";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: "Sawa Sacco | Save together, borrow fairly", template: "%s | Sawa Sacco" },
  description:
    "Sawa Savings and Credit Co-operative Society serves the FCS Group community in Nairobi with fair-rate loans, savings and member-owned governance since 1983.",
  openGraph: { title: "Sawa Sacco", description: "Save together. Borrow fairly.", type: "website", locale: "en_KE" },
};

export const viewport: Viewport = { themeColor: "#5a0f16" };

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FinancialService",
  name: site.legalName,
  url: site.url,
  foundingDate: String(site.founded),
  telephone: "+254720878754",
  email: site.email,
  address: {
    "@type": "PostalAddress",
    streetAddress: "West Park Suites, 4th Floor, 3A, Ojijo Road",
    addressLocality: "Nairobi",
    postOfficeBoxNumber: "46143",
    postalCode: "00100",
    addressCountry: "KE",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-KE">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold">
          Skip to content
        </a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </body>
    </html>
  );
}
