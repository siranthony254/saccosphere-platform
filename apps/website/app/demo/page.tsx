import { Sandbox } from '@/components/demo/Sandbox'

export const metadata = {
  title: 'Interactive demo',
  description: 'Explore the SaccoSphere dashboard and try a loan review or a savings contribution using fictional records.',
}

export default function DemoPage() {
  return <main className="demo bg-surface px-4 pb-20 pt-28">
    <div className="mx-auto max-w-wide">
      <p className="demo-label">SaccoSphere · Interactive demo</p>
      <h1 className="font-serif text-4xl">Run a sample SACCO</h1>
      <p className="my-4 max-w-2xl text-ink-soft">Explore Horizon Cooperative using fictional records. No sign-in, payments or saved changes. Please use sample names only.</p>
      <Sandbox />
      <a className="demo-action mt-7" href="/for-saccos#demo">Request a guided demo</a>
    </div>
  </main>
}
