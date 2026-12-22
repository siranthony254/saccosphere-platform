import { useState } from 'react'

// Presentation model only. A provider can be attached once the admin-ask contract is published.
type SourcedAnswer={text:string;sources:{title:string;reference:string}[]}
export function Answer({answer}:{answer:SourcedAnswer}){
  const sources=answer.sources.filter(s=>s.title.trim() && s.reference.trim())
  if(!sources.length)return <p role="alert">No supporting sources were returned. Check the original reports.</p>
  return <article className="mt-4 space-y-3">
    <p className="whitespace-pre-wrap">{answer.text}</p>
    <h3 className="font-semibold">Sources</h3>
    <ol>{sources.map((s,i)=><li key={i}>{s.title} · {s.reference}</li>)}</ol>
  </article>
}
export function AdminAsk({ask}:{ask?:(question:string)=>Promise<SourcedAnswer>}){
  const [result,set]=useState<SourcedAnswer>()
  const [busy,loading]=useState(false)
  const [error,fail]=useState('')
  return <section className="bg-white border rounded p-4">
    <h2 className="font-bold">Ask about your reports</h2>
    {!ask?<p>Administrative assistance is coming soon.</p>:<form onSubmit={async event=>{
      event.preventDefault()
      const question=String(new FormData(event.currentTarget).get('question')??'').trim()
      if(!question||busy)return
      loading(true);fail('');set(undefined)
      try{set(await ask(question))}catch(e){fail((e as Error).message)}finally{loading(false)}
    }}>
      <textarea name="question" placeholder="Ask a question about a report" className="block w-full border rounded p-2" required disabled={busy}/>
      <button className="rounded bg-emerald-800 text-white p-2" disabled={busy}>Ask</button>
    </form>}
    {error && <p role="alert">{error}</p>}
    {result && <Answer answer={result}/>}
  </section>
}
