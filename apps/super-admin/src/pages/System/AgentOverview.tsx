import { useQuery, useMutation } from '@tanstack/react-query'
import { agents } from '@saccosphere/api-client'
export function AgentOverview(){
  const list=useQuery({queryKey:['agent-overview'],queryFn:agents.overview,retry:false})
  const pause=useMutation({mutationFn:agents.stopPlatform,onSuccess:()=>list.refetch()})
  const resume=useMutation({mutationFn:agents.resumePlatform,onSuccess:()=>list.refetch()})
  return <section className="p-4 rounded-xl border mb-4 text-sm space-y-2">
    <h2 className="font-semibold">Platform agents</h2>
    {list.error && <p>Agent overview unavailable.</p>}
    {list.data?.map(r=><p key={r.sacco_id}>{r.sacco_name} · {r.agents} agents · KES {r.spend} · Error rate {r.error_rate}</p>)}
    {!!list.data?.length && <button className="border rounded text-red-700 p-2" disabled={pause.isPending}
      onClick={()=>{if(confirm('Pause all agents for every SACCO on the platform?'))pause.mutate()}}>Pause all platform agents</button>}
    {!!list.data?.length && <button className="border rounded p-2 ml-2" disabled={resume.isPending}
      onClick={()=>{if(confirm("Resume agents across the platform? Each SACCO's own pause stays in place."))resume.mutate()}}>Resume platform agents</button>}
    {pause.isSuccess && <p role="status">Platform pause requested.</p>}
    {resume.isSuccess && <p role="status">Platform agents resumed.</p>}
    {resume.error && <p role="alert">{resume.error.message}</p>}
    {pause.error && <p role="alert">{pause.error.message}</p>}
  </section>
}
