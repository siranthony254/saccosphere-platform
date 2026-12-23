import { CountUp } from '../CountUp'
// Presentation from sacco-admin Dashboard.tsx, using the public theme and local snapshot.
import { kes, metrics as d, institution } from '@/lib/demo'
import { Trend } from './Trend'
function MetricCard({ label, value, delta, deltaColor = 'text-violet' }: { label: string; value: string; delta?: string; deltaColor?: string }) {
  return (
    <div className="bg-white border border-[#e5ede9] rounded-[10px] p-3">
      <div className="text-[10px] text-ink-soft mb-1.5 font-medium uppercase tracking-widest">{label}</div>
      <div className="text-sm sm:text-lg xl:text-xl break-words font-semibold text-ink leading-none mb-1"><CountUp value={value}/></div>
      {delta && <div className={`text-[11px] ${deltaColor}`}>{delta}</div>}
    </div>
  )
}


export function Overview({extra=0}:{extra?:number}){
  const fmt=(v:number)=>'KES '+(v/1e6).toFixed(1)+'M'
  return <div className="space-y-3 rounded-2xl border border-white/20 bg-surface p-3 text-left text-ink shadow-xl sm:p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><p className="text-sm font-semibold">{institution}</p>
      <p className="text-xs text-ink-soft">SACCO Admin · Dashboard</p></div>
      <span className="rounded-full bg-violet/10 px-3 py-1 text-[11px] font-semibold text-violet">Sample data</span>
    </div>
    <div className="grid grid-cols-2 gap-2">
      <MetricCard label="Total members" value={d.total_members.toLocaleString('en-KE')} />
      <MetricCard label="Total savings" value={extra ? kes(d.total_savings_kes+extra) : fmt(d.total_savings_kes)} />
      <MetricCard label="Active loans" value={d.active_loans_count.toLocaleString('en-KE')} delta={fmt(d.active_loans_kes)+' outstanding'} deltaColor="text-accent-dark"/>
      <MetricCard label="Default rate" value={d.default_rate_pct+'%'} />
    </div>
    <Trend extra={extra} />
  </div>
}
