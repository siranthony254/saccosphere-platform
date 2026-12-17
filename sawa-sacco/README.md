# Sawa Sacco website

Next.js (App Router), TypeScript and Tailwind CSS v4. Every page is statically generated, so it is fast, cheap to host and easy to deploy on Vercel, Netlify or any Node host.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
```

## Where things live

| To change | Edit |
|---|---|
| Phone, email, address, hours, fees | `src/lib/site.ts` |
| Loan and savings products | `src/lib/products.ts` (each entry gets its own page automatically) |
| Lending policy rules | `src/lib/policy.ts` |
| Directors and committees | `src/lib/people.ts` |
| Notices, minutes, accounts and form lists | `src/lib/documents.ts` |
| Colours and fonts | `src/app/globals.css` (`@theme` block) |

## Add director photos

Save a photo in `public/directors/` named after the person, in lower case with hyphens:
`paul-kigame.jpg`, `joy-omondi.jpg`, `anthony-mwikia.jpg` and so on (`.png` and `.webp` work too). The branded placeholder is replaced automatically at the next build. Use portrait photos, ideally 800 x 1000 px or larger.

## Add forms and documents

- Forms go in `public/forms/` using the file names listed in `src/lib/documents.ts`. Converting the old `.doc` files to PDF is recommended, then update the file names in that list.
- Notices, minutes and accounts go in `public/documents/`.
- A Download button appears only when the file exists. Until then the row shows "Ask at the office", so nothing ever links to a dead page.

## Please confirm with the Sacco before launch

1. **Deposits figure.** The old site printed "Ksh. 304,897,995 Million". We read it as KSh 304,897,995 (about KSh 304.9 million). Update `src/app/page.tsx` and `src/app/about/page.tsx` with a current figure and date.
2. **Membership numbers** (458 members) are as at 31 December 2021. Replace with current numbers.
3. **Monthly deposit of KSh 6,000** and the **10% deposit rule** both appear in the old lending requirements. Confirm the exact wording in `src/lib/policy.ts`.
4. **Core Values page.** It was not in the screenshots, so none of its text is reproduced. The About page uses the Sacco's stated objectives instead. Add the values if the Sacco wants them shown.
5. **Committee role titles** were expanded for clarity (for example "Chair, Credit" became "Chair, Credit Committee"). Check them in `src/lib/people.ts`.
6. **Logo.** `src/components/Logo.tsx` is a redraw of the mark. Replace it with the original artwork.
7. **Quick Cash benefits.** The old page had a "Benefits" heading with no content, so none is shown.
8. **Email address.** A domain address such as `info@sawasacco.com` is more credible than a Yahoo address.

## Ideas for phase two

- Member portal with balances and loan statements
- M-Pesa paybill details and contribution reminders
- Online forms and a loan application tracker
- Contact form that sends email directly (the current one opens the visitor's email app; see `src/components/ContactForm.tsx`)
- A news section the Sacco can update without a developer (headless CMS)

## Design notes

The palette comes from the Sawa logo red, deepened to a maroon for large surfaces. Headlines use Young Serif and body text uses Figtree, both bundled locally, so there is no external font request. The vertical strokes in the logo become the site's single graphic motif. The loan calculator is the centrepiece of the home page because "how much can I borrow?" is the question members ask most.
