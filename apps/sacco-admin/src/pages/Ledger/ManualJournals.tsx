import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, generateIdempotencyKey, nairobiToday } from '@saccosphere/api-client'
import { formatKES, currencyCode } from '@saccosphere/config'
import { usePermission } from '../../hooks/useCapabilities'
import { StepUpModal } from '../../components/auth/StepUpModal'

const blank = () => ({account:'',side:'debit',amount:''})
const input = 'border rounded p-2 bg-white min-w-0'
export function ManualJournals() {
  const cache = useQueryClient()
  const view = usePermission('GL_MANUAL_JOURNAL_VIEW')
  const accounts = usePermission('GL_ACCOUNT_LIST_VIEW')
  const create = usePermission('GL_MANUAL_JOURNAL_CREATE') && accounts
  const chart = useQuery({queryKey:['gl-accounts'],queryFn:api.saccoAdmin.glAccounts,enabled:accounts})
  const history = useQuery({queryKey:['manual-journals'],queryFn:()=>api.saccoAdmin.journals(),enabled:view})
  const [lines,setLines] = useState([blank(),{...blank(),side:'credit'}])
  const [day,setDay] = useState(nairobiToday)
  const [description,setDescription] = useState('')
  const [reference,setReference] = useState('')
  const [verify,setVerify] = useState(false)
  const keys = useRef(new Map<string,string>())
  const submit = useMutation({
    retry:false,
    mutationFn: async (code?:string) => {
      const body = {business_date:day,description:description.trim(),reference:reference.trim(),
        lines:lines.map(l=>({gl_account:l.account,[l.side]:l.amount}))}
      const fingerprint = JSON.stringify(body)
      const key = keys.current.get(fingerprint) ?? generateIdempotencyKey()
      keys.current.set(fingerprint,key)
      const result = await api.saccoAdmin.submitJournal({...body,verification_code:code},key)
      keys.current.delete(fingerprint)
      return result
    },
    onError:(error) => setVerify((error as {status?:number}).status === 428),
    onSuccess:()=>{
      setVerify(false)
      setDescription('')
      setReference('')
      setLines([blank(),{...blank(),side:'credit'}])
    },
    onSettled:()=>cache.invalidateQueries({queryKey:['manual-journals']}),
  })
  const update = (i:number,patch:Partial<ReturnType<typeof blank>>) =>
    setLines(lines.map((l,n)=>n===i ? {...l,...patch} : l))
  const total = (side:string) => lines.reduce((n,l)=>n+(l.side===side ? Math.round(Number(l.amount)*100) : 0),0)
  const balanced = total('debit')>0 && total('credit')===total('debit')
  return <section className="p-4 bg-white rounded-lg space-y-4 text-sm">
    <h2 className="font-semibold">Manual journals</h2>
    {chart.isError && <p role="alert">Unable to load the chart of accounts.</p>}
    {create && <form onSubmit={e=>{e.preventDefault(); if (!submit.isPending && balanced) submit.mutate(undefined)}}>
      <fieldset disabled={submit.isPending || verify} className="space-y-3">
        <p>Choose different accounts for debits and credits. A second administrator must approve the journal before posting.</p>
        <div className="flex flex-wrap gap-2">
          <input className={input} aria-label="Business date" type="date" required max={nairobiToday()} value={day} onChange={e=>setDay(e.target.value)}/>
          <input className={input} placeholder="Description" required maxLength={255} value={description} onChange={e=>setDescription(e.target.value)}/>
          <input className={input} placeholder="Reference (optional)" maxLength={100} value={reference} onChange={e=>setReference(e.target.value)}/>
        </div>
        {lines.map((line,i)=><div key={i} className="flex gap-2 flex-wrap">
          <select className={input+' flex-1'} aria-label={'Account '+(i+1)} required value={line.account} onChange={e=>update(i,{account:e.target.value})}>
            <option value="">Choose account</option>
            {chart.data?.map(a=><option key={a.id} value={a.id} disabled={!a.accepts_manual_journal}>{a.code} · {a.name} {a.manual_journal_blocked_reason}</option>)}
          </select>
          <select className={input} aria-label={'Side '+(i+1)} value={line.side} onChange={e=>update(i,{side:e.target.value})}><option value="debit">Debit</option><option value="credit">Credit</option></select>
          <input className={input} aria-label={`${currencyCode()} amount `+(i+1)} placeholder={`${currencyCode()}`} type="number" min="0.01" step="0.01" required value={line.amount} onChange={e=>update(i,{amount:e.target.value})}/>
          <button type="button" disabled={lines.length<=2} onClick={()=>setLines(lines.filter((_,n)=>n!==i))}>Remove</button>
        </div>)}
        <button type="button" disabled={lines.length>=100} onClick={()=>setLines([...lines,blank()])}>+ Add line</button>
        <p>Debits {formatKES(total('debit')/100)} · Credits {formatKES(total('credit')/100)}</p>
        <button className="bg-mint-700 text-white rounded p-2 disabled:opacity-50" disabled={!balanced || !description.trim() || chart.isError}>Submit for approval</button>
      </fieldset>
    </form>}
    {verify && <StepUpModal isOpen title="Verify manual journal" description="Enter your verification code to request approval."
      error={submit.variables ? submit.error?.message : undefined} onClose={()=>setVerify(false)}
      onSubmitCode={code=>{if (!submit.isPending) submit.mutate(code)}}/>}
    {submit.isSuccess && <p role="status">Submitted for approval · {submit.data.id}</p>}
    {submit.isError && !verify && <p role="alert">{submit.error.name==='ZodError' ? 'Check the journal lines and verify the journal history before retrying.' : submit.error.message}</p>}
    {view && <button onClick={()=>history.refetch()}>Refresh journal history</button>}
    {history.isError && <p role="alert">Journal history unavailable.</p>}
    {history.data?.length===0 && <p>No manual journals yet.</p>}
    {history.data?.map(j=><details key={j.id} className="border-t pt-2">
      <summary>{j.business_date} · {j.description} · {formatKES(j.total_amount)} · {j.status}</summary>
      <p>{j.reference} {j.failure_reason}</p>
      {j.lines.map((l,i)=><p key={i}>{l.gl_account_code} · {l.gl_account_name} · Debit {formatKES(l.debit)} · Credit {formatKES(l.credit)}</p>)}
    </details>)}
    {!create && !view && <p>Your role does not include manual journals.</p>}
  </section>
}
