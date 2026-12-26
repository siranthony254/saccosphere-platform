import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { adminAsk, type AdminAskAnswer } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { errorMessage } from '../hooks/apiErrors'

const button = 'rounded bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const card = 'rounded-xl border border-border bg-surface p-4 shadow-sm'

const EXAMPLES = [
  'How are collections doing compared with what was due?',
  'Did arrears over 30 days go up?',
  'What is waiting for me today?',
  'What did our last audited accounts show?',
]

/** /ask (F-39): the admin AI assistant, a paid add-on. */
export function AskAI() {
  const [question, setQuestion] = useState('')
  const [asked, setAsked] = useState('')
  const ask = useMutation({ mutationFn: adminAsk.ask, onSuccess: () => setAsked(question.trim()) })
  const ready = question.trim().length >= 3 && question.length <= 500 && !ask.isPending

  return <section className="grid max-w-3xl gap-5 p-6">
    <header className="grid gap-1">
      <h1 className="text-lg font-semibold">Ask AI</h1>
      <p className="text-sm text-ink-muted">Ask about your own figures in plain words. The answer shows the figures it used, and
        it only covers the branches you work in. If you can see past reports, it also reads the figures typed in for them and up to three kept files that
        match your question (PDF, Excel, Word or CSV). Member names, ID, phone and account numbers are removed before
        anything is sent to the AI. Each question counts
        towards your monthly AI limit.</p>
    </header>

    <form className={card + ' grid gap-3'} onSubmit={event => { event.preventDefault(); if (ready) ask.mutate(question) }}>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Your question</span>
        <textarea className="min-h-20 rounded border p-2" maxLength={500} value={question}
          onChange={event => { ask.reset(); setQuestion(event.target.value) }}
          placeholder="For example: how are collections doing?" disabled={ask.isPending} />
      </label>
      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map(example => <button type="button" key={example} className="rounded-full border px-3 py-1 text-xs"
          onClick={() => { ask.reset(); setQuestion(example) }}>{example}</button>)}
      </div>
      <div className="flex items-center gap-3">
        <button className={button} disabled={!ready}>{ask.isPending ? 'Working it out…' : 'Ask'}</button>
        <span className="text-xs text-ink-muted">{question.length}/500</span>
      </div>
      {ask.error && <p role="alert" className="text-sm text-red-700">{errorMessage(ask.error)}</p>}
    </form>

    {ask.data && <AnswerCard question={asked} answer={ask.data} />}
  </section>
}

function AnswerCard({ question, answer }: { question: string; answer: AdminAskAnswer }) {
  const live = answer.sources.filter(source => source.origin === 'LIVE')
  const past = answer.sources.filter(source => source.origin === 'PAST_REPORT')
  const files = answer.sources.filter(source => source.origin === 'REPORT_FILE')
  return <article className={card + ' grid gap-3'} aria-live="polite">
    <p className="text-xs text-ink-muted">{question}</p>
    <p className="whitespace-pre-wrap">{answer.answer}</p>
    {!answer.checked && <p className="text-xs text-ink-muted">These are your latest figures instead.</p>}
    <div className="grid gap-1">
      <h2 className="text-sm font-semibold">{answer.checked ? 'Figures used' : 'Your figures'}</h2>
      <p className="text-xs text-ink-muted">{answer.scope} · {answer.figures_date ? `daily figures for ${answer.figures_date}` : 'no daily figures yet'}</p>
      {live.length > 0 && <SourceTable rows={live} />}
    </div>
    {past.length > 0 && <div className="grid gap-1">
      <h2 className="text-sm font-semibold">From your past reports</h2>
      <RedWarning>{past[0].warning}</RedWarning>
      <SourceTable rows={past} />
    </div>}
    {files.length > 0 && <div className="grid gap-1">
      <h2 className="text-sm font-semibold">Report files read</h2>
      <RedWarning>{files[0].warning}</RedWarning>
      <ul className="grid gap-1 text-sm">
        {files.map(file => <li key={file.key} className="flex justify-between gap-2 border-t py-1.5">
          <span>{file.label}</span>
          <Link className="text-xs text-violet-700 underline" to={file.link}>Open</Link>
        </li>)}
      </ul>
    </div>}
    <p className="text-xs text-ink-muted">A guide for staff, not a decision. Check the figures before acting on them.</p>
  </article>
}

function SourceTable({ rows }: { rows: AdminAskAnswer['sources'] }) {
  return <table className="w-full text-sm">
        <tbody>
          {rows.map(source => <tr key={source.key} className="border-t">
            <td className="py-1.5 pr-2">{source.label}</td>
            <td className="py-1.5 pr-2 text-right font-medium tabular-nums">
              {source.unit === 'KSh' ? `KSh ${source.value}` : source.unit === '%' ? `${source.value}%` : source.value}
            </td>
            <td className="py-1.5 text-right"><Link className="text-xs text-violet-700 underline" to={source.link}>Open</Link></td>
          </tr>)}
        </tbody>
      </table>
}
