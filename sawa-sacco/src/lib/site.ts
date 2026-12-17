/**
 * Single source of truth for contact details and site-wide copy.
 * Change a value here and it updates everywhere on the site.
 */
export const site = {
  name: "Sawa Sacco",
  legalName: "Sawa Savings and Credit Co-operative Society Ltd",
  tagline: "Striving to Excel",
  url: "https://sawasacco.com",
  registeredUnder: "Co-operative Societies Act, Cap 490 of the laws of Kenya",
  founded: 1983,
  address: {
    lines: [
      "West Park Suites, 4th Floor, 3A",
      "Ojijo Road, opposite Parklands Police Station",
    ],
    postal: "P O Box 46143 - 00100",
    city: "Nairobi",
  },
  phones: [
    { label: "0720 878754", href: "tel:+254720878754" },
    { label: "0728 834858", href: "tel:+254728834858" },
  ],
  // Tip for the client: a domain email such as info@sawasacco.com reads as more trustworthy.
  email: "Sawasacco@yahoo.com",
  hours: "8.00 am to 5.00 pm",
  fees: { registration: 500, minimumShare: 4000 },
} as const;

export const nav = [
  { href: "/about", label: "About" },
  { href: "/leadership", label: "Leadership" },
  { href: "/products", label: "Products" },
  { href: "/lending-policy", label: "Lending policy" },
  { href: "/notices", label: "Notices" },
  { href: "/contact", label: "Contact" },
] as const;

export const memberCompanies = [
  "FCS Group head office",
  "Knight Frank Kenya",
  "ICEA LION Group",
  "Riverside Park",
  "Auto Sterile EA Limited",
  "Kahuho Holdings Limited",
] as const;
