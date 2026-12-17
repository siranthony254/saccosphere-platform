import { Bars } from "./Bars";

export function PageHero({ title, lead, children }: { title: string; lead?: string; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-maroon text-white">
      <Bars className="absolute inset-y-0 right-0 hidden h-full pr-6 md:flex" />
      <div className="wrap relative py-16 md:py-20">
        <h1 className="h-display max-w-3xl">{title}</h1>
        {lead && <p className="mt-5 max-w-2xl text-lg text-white/80 md:text-xl">{lead}</p>}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  );
}
