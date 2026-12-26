import { StepUpModal } from '../../components/auth/StepUpModal'
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { organisations } from '@saccosphere/api-client'
import { organisationProfiles, organisationTypes, type OrganisationType } from '@saccosphere/schemas'
import { Card } from '../../components/ui/Card'

export function OrganisationChange({ id, current }: { id: string; current: OrganisationType }) {
  const [target, setTarget] = useState<OrganisationType | ''>('')
  const [reason, setReason] = useState('')
  const [licence, setLicence] = useState('')
  const [challenge, stepUp] = useState(false)
  const licences = target ? organisationProfiles[target].licences : []
  const preview = useMutation({ mutationFn: (type: OrganisationType) => organisations.preview(id, type, licence || undefined) })
  const request = useMutation({ mutationFn: ({type,code}:{type:OrganisationType;code?:string}) => organisations.request(id,type,reason,licence || undefined,code),
    onSuccess:()=>stepUp(false),
    onError:(err:Error & {status?:number})=>{
      if(err.status===428){stepUp(true);return}
      stepUp(false)
      preview.reset()
    } })
  const busy = preview.isPending || request.isPending
  const result = preview.data
  return <Card title="Organisation type" className="my-4">
    <p className="text-sm mb-3">Current type · {organisationProfiles[current]?.label ?? current}. Changes require a second super administrator. A type must be switched on under Feature switches first.</p>
    {request.data ? <p role="status">Waiting for a second approver · {request.data.approval_request_id}</p> :
      <div className="space-y-3 text-sm">
        <select className="border p-2 rounded" aria-label="New organisation type" disabled={busy} value={target}
          onChange={event => { setTarget(event.target.value as typeof target); preview.reset(); request.reset(); setReason(''); setLicence('') }}>
          <option value="">Choose new type</option>
          {organisationTypes.filter(type => type !== current).map(type => <option key={type} value={type}>{organisationProfiles[type].label}</option>)}
        </select>
        {target && <select aria-label="New licence" className="ml-3 border p-2 rounded" value={licence} disabled={busy}
          onChange={e=>{setLicence(e.target.value);preview.reset();request.reset()}}>
          <option value="">Keep current licence</option>
          {licences.map(code=><option key={code}>{code}</option>)}
        </select>}
        <button className="ml-3 text-violet-700 disabled:opacity-50" disabled={busy || !target}
          onClick={() => { request.reset(); if (target) preview.mutate(target) }}>Preview changes</button>
        {result && <>
          <p>Features lost · {result.features_lost.join(', ') || 'None'}</p>
          <p>Features gained · {result.features_gained.join(', ') || 'None'}</p>
          {(!result.allowed || result.blockers.length > 0) ? <div role="alert">
            Change blocked
            {result.blockers.map(b => <p key={b.code}>{b.code.replace(/_/g,' ')} · {b.count}</p>)}
          </div> : <>
            <textarea aria-label="Reason for type change" className="block w-full border rounded p-2"
              maxLength={500} placeholder="Reason for change" disabled={busy} value={reason} onChange={e => setReason(e.target.value)} />
            <button className="bg-violet-700 rounded text-white px-3 py-2 disabled:opacity-50"
              disabled={busy || !reason.trim()} onClick={() => target && request.mutate({type:target})}>Request approval</button>
          </>}
        </>}
        {(preview.error || request.error) && <p role="alert">{(preview.error ?? request.error)?.message}</p>}
      </div>}
    <StepUpModal isOpen={challenge} title="Verify organisation change" description="Verify this request before submitting it for approval."
      error={request.error?.message} onClose={()=>stepUp(false)}
      onSubmitCode={code=>{if(target&&!request.isPending) request.mutate({type:target,code})}} />
  </Card>
}
