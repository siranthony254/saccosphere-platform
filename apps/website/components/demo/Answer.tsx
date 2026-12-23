// SACCO Admin AdminAsk.tsx source display.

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
