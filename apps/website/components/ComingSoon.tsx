// Marks something the website names but SACCOs cannot use yet.
// Driven by lib/releases.ts.
export function ComingSoon({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        dark ? 'bg-white/10 text-white/80' : 'bg-violet/10 text-violet'
      }`}
    >
      Coming soon
    </span>
  )
}
