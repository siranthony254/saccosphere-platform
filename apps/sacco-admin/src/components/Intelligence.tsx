import { useState } from 'react'

// The catalogue is descriptive only. Access, results and exports must come from the server.
const availableLater = ['Advanced Portfolio','Predictive Risk','Treasury','Member','Institutional','Network']
type ModuleView = {
  title:string
  asOf:string
  metrics:{label:string;display:string}[]
  run?:()=>Promise<void>
  download?:()=>Promise<void>
}
export function Intelligence({modules}:{modules?:ModuleView[]}){
  const [busy,set]=useState(false)
  const [notice,notify]=useState('')
  async function request(action:()=>Promise<void>,message:string){
    if(busy)return
    set(true);notify('')
    try{await action();notify(message)}catch(error){notify((error as Error).message)}finally{set(false)}
  }
  return <details className="p-4 rounded-lg border bg-white mb-4 text-sm">
    <summary className="font-semibold cursor-pointer">Intelligence · {modules?'Your modules':'Coming soon'}</summary>
    {modules===undefined?<ul className="mt-3">{availableLater.map(name=><li key={name}>{name} Intelligence</li>)}</ul>:
      modules.length===0?<p>No modules are active for this organisation.</p>:
        modules.map(m=><section key={m.title} className="border-t mt-3 pt-3 space-y-2">
          <h3 className="font-bold">{m.title}</h3>
          <p>As of {m.asOf}</p>
          <dl>{m.metrics.map(row=><div key={row.label} className="flex justify-between"><dt>{row.label}</dt><dd>{row.display}</dd></div>)}</dl>
          {m.run && <button disabled={busy} className="border rounded p-2" onClick={()=>void request(m.run!,'Report requested')}>Run report</button>}
          {m.download && <button disabled={busy} className="border rounded p-2" onClick={()=>void request(m.download!,'Export requested')}>Export</button>}
        </section>)}
    {notice && <p role="status">{notice}</p>}
  </details>
}
