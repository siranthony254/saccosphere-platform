// SACCO Admin Dashboard liquidity and NPL widgets with a fixed June snapshot.
import { nplRatio } from '@/lib/demo'

export function Reserves(){
  const liquidity = {at_risk:false,available_reserves:32000000,pending_disbursements:4800000,utilisation_pct:15}
  const npl = {npl_ratio_pct:nplRatio,watch:{loan_count:116},substandard:{loan_count:52},doubtful:{loan_count:21},loss:{loan_count:9}}
  const fmt=(v:number)=>'KES '+(v/1e6).toFixed(1)+'M'
  return <>
      {/* Liquidity & NPL Analytics Widgets */}
      <div className="grid  gap-4 mb-5">
        {/* Liquidity Status Card */}
        <div className="bg-white border border-[#e5ede9] rounded-[10px] p-4">
          <div className="flex flex-wrap justify-between items-center mb-3">
            <div className="font-semibold text-sm text-ink">Liquidity Status & Reserves</div>
            {liquidity && (
              <span className={`px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold ${
                liquidity.at_risk ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
              }`}>
                {liquidity.at_risk ? 'AT RISK' : 'HEALTHY'}
              </span>
            )}
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap justify-between py-1 border-b border-rule">
              <span className="text-xs text-ink-soft">Available Reserves</span>
              <span className="text-xs font-semibold text-ink">{liquidity ? fmt(liquidity.available_reserves) : '—'}</span>
            </div>
            <div className="flex flex-wrap justify-between py-1 border-b border-rule">
              <span className="text-xs text-ink-soft">Pending Disbursements</span>
              <span className="text-xs font-semibold text-ink-soft">{liquidity ? fmt(liquidity.pending_disbursements) : '—'}</span>
            </div>
            <div className="flex flex-wrap justify-between py-1">
              <span className="text-xs text-ink-soft">Reserve Utilisation</span>
              <span className="text-xs font-bold text-emerald-700">
                {liquidity ? `${liquidity.utilisation_pct}%` : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* NPL Non-Performing Loans Classification */}
        <div className="bg-white border border-[#e5ede9] rounded-[10px] p-4">
          <div className="flex flex-wrap justify-between items-center mb-3">
            <div className="font-semibold text-sm text-ink">Non-Performing Loans (NPL)</div>
            <span className="text-xs font-bold text-red-700">
              NPL Ratio: {npl ? `${npl.npl_ratio_pct.toFixed(2)}%` : '—'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="bg-amber-50 px-0.5 py-2 rounded-lg">
              <div className="text-[9px] sm:text-[10px] text-amber-800 font-medium uppercase">Watch</div>
              <div className="text-sm font-bold text-amber-900">{npl?.watch.loan_count ?? '—'}</div>
            </div>
            <div className="bg-orange-50 px-0.5 py-2 rounded-lg">
              <div className="text-[9px] sm:text-[10px] text-orange-800 font-medium uppercase">Substandard</div>
              <div className="text-sm font-bold text-orange-900">{npl?.substandard.loan_count ?? '—'}</div>
            </div>
            <div className="bg-red-50 px-0.5 py-2 rounded-lg">
              <div className="text-[9px] sm:text-[10px] text-red-800 font-medium uppercase">Doubtful</div>
              <div className="text-sm font-bold text-red-900">{npl?.doubtful.loan_count ?? '—'}</div>
            </div>
            <div className="bg-red-100 px-0.5 py-2 rounded-lg">
              <div className="text-[9px] sm:text-[10px] text-red-900 font-medium uppercase">Loss</div>
              <div className="text-sm font-bold text-red-950">{npl?.loss.loan_count ?? '—'}</div>
            </div>
          </div>
        </div>
      </div>

  </>
}
