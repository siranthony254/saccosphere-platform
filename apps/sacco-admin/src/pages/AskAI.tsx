import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminAsk, type AdminAskAnswer, type AIPlan } from '@saccosphere/api-client'
import { availableApis } from '@saccosphere/schemas'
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

type Turn = { id: number; question: string; answer: AdminAskAnswer }

/** /ask (F-39): the admin AI assistant, a paid add-on. */
export function AskAI() {
  const [question, setQuestion] = useState('')
  const [pending, setPending] = useState('')
  // This visit's questions and answers only; nothing is kept after the page closes.
  const [turns, setTurns] = useState<Turn[]>([])
  const end = useRef<HTMLDivElement>(null)
  const client = useQueryClient()
  const plan = useQuery({ queryKey: ['ai-plan'], queryFn: adminAsk.plan, retry: false, enabled: availableApis.aiAllowance })
  const ask = useMutation({
    mutationFn: adminAsk.ask,
    onMutate: asked => { setPending(asked.trim()) },
    onSuccess: (answer, asked) => {
      setTurns(list => [...list, { id: Date.now(), question: asked.trim(), answer }])
      setQuestion('')
      void client.invalidateQueries({ queryKey: ['ai-plan'] })
    },
  })
  const ready = question.trim().length >= 3 && question.length <= 500 && !ask.isPending
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'end' })
  }, [turns.length, ask.isPending])

  return <section className="grid max-w-3xl gap-5 p-6">
    <header className="grid gap-1">
      <h1 className="text-lg font-semibold">Ask AI</h1>
      <p className="text-sm text-ink-muted">Ask about your own figures in plain words. The answer shows the figures it used, and
        it only covers the branches you work in. If you can see past reports, it also reads the figures typed in for them and up to three kept files that
        match your question (PDF, Excel, Word or CSV). Member names, ID, phone and account numbers are removed before
        anything is sent to the AI. Each question counts
        towards your plan's questions for the month.</p>
    </header>

    {plan.data && <PlanCard plan={plan.data} />}

    {(turns.length > 0 || ask.isPending) && <div className="grid gap-4" aria-label="Your questions and answers this visit">
      {turns.map(turn => <div key={turn.id} className="grid gap-2">
        <QuestionBubble text={turn.question} />
        <AnswerCard answer={turn.answer} />
      </div>)}
      {ask.isPending && <div className="grid gap-2">
        <QuestionBubble text={pending} />
        <Thinking />
      </div>}
      <p className="text-center text-[11px] text-ink-muted">Each question is answered on its own, from your latest figures.
        This conversation is not kept after you leave the page.</p>
    </div>}
    <div ref={end} />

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

  </section>
}

const day = (iso: string | null) => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-KE', { day: 'numeric', month: 'short' }) : ''

/** F-40: the SACCO's AI plan, priced by member count, and the questions left. */
function PlanCard({ plan }: { plan: AIPlan }) {
  const month = plan.month
  const today = plan.today
  const left = Math.max(month.limit - month.used, 0)
  return <div className={card + ' grid gap-2 text-sm'}>
    {plan.warning && <RedWarning>{plan.warning}</RedWarning>}
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="font-semibold">{plan.plan ? `${plan.plan.name} plan` : 'AI plan'}</h2>
      <span className="text-ink-muted">
        {plan.monthly_fee ? `KES ${Number(plan.monthly_fee).toLocaleString('en-KE')} a month` : 'Price agreed with SaccoSphere'}
        {' '}· {plan.members.toLocaleString('en-KE')} members</span>
    </div>
    <p><strong>{left.toLocaleString('en-KE')}</strong> of {month.limit.toLocaleString('en-KE')} questions left this month
      {month.renews_on && <> (renews {day(month.renews_on)})</>}.
      {today && today.limit > 0 && <> You have asked {today.used} of your {today.limit} today.</>}</p>
    <div className="h-2 overflow-hidden rounded bg-gray-100" aria-hidden>
      <div className="h-2 bg-violet-600" style={{ width: `${month.limit ? Math.min(100, (month.used / month.limit) * 100) : 100}%` }} />
    </div>
  </div>
}

function QuestionBubble({ text }: { text: string }) {
  return <div className="flex justify-end">
    <p className="chat-in max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-br-md px-4 py-2.5 text-sm text-white shadow-sm"
      style={{ background: 'linear-gradient(135deg, rgb(var(--accent-500)), rgb(var(--accent-700)))' }}>{text}</p>
  </div>
}

function Thinking() {
  return <div className="flex" role="status">
    <div className={card + ' chat-in flex items-center gap-1.5 rounded-2xl rounded-bl-md px-4 py-3'}>
      <span className="sr-only">Working it out…</span>
      {[0, 1, 2].map(i => <span key={i} aria-hidden className="typing-dot h-2 w-2 rounded-full bg-ink-muted"
        style={{ animationDelay: `${i * 160}ms` }} />)}
    </div>
  </div>
}

function AnswerCard({ answer }: { answer: AdminAskAnswer }) {
  const live = answer.sources.filter(source => source.origin === 'LIVE')
  const past = answer.sources.filter(source => source.origin === 'PAST_REPORT')
  const files = answer.sources.filter(source => source.origin === 'REPORT_FILE')
  return <article className={card + ' chat-in mr-auto grid max-w-[92%] gap-3 rounded-2xl rounded-bl-md'} aria-live="polite">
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
