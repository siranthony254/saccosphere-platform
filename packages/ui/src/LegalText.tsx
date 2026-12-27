import type { ReactNode } from 'react'
import { RedWarning } from './RuleBook'

/**
 * Shows a platform document (terms, privacy notice and the rest) from its
 * plain text. "## " starts a heading, "- " a bullet (two-space indented lines
 * continue it), a blank line a new paragraph, and **text** is bold. Other
 * lines join the paragraph above. "[To confirm: …]" is a point still waiting
 * for a decision or a lawyer and is shown in red. Builds React elements only,
 * never HTML, so nothing in the text can add markup to the page.
 */
export function LegalText({ body, className = '' }: { body: string; className?: string }) {
  const blocks: ReactNode[] = []
  let paragraph: string[] = []
  let bullets: string[] = []
  const flushParagraph = () => {
    if (paragraph.length) blocks.push(<p key={blocks.length} className="leading-relaxed">{inline(paragraph.join(' '))}</p>)
    paragraph = []
  }
  const flushBullets = () => {
    if (bullets.length) blocks.push(<ul key={blocks.length} className="list-disc space-y-1.5 pl-5 leading-relaxed">
      {bullets.map((b, i) => <li key={i}>{inline(b)}</li>)}
    </ul>)
    bullets = []
  }
  for (const raw of body.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd()
    if (!line.trim()) { flushParagraph(); flushBullets(); continue }
    if (line.startsWith('## ')) {
      flushParagraph(); flushBullets()
      blocks.push(<h3 key={blocks.length} className="pt-2 text-base font-semibold text-ink">{inline(line.slice(3))}</h3>)
    } else if (line.startsWith('- ')) {
      flushParagraph(); bullets.push(line.slice(2))
    } else if (line.startsWith('  ') && bullets.length) {
      bullets[bullets.length - 1] += ' ' + line.trim()
    } else {
      flushBullets(); paragraph.push(line.trim())
    }
  }
  flushParagraph(); flushBullets()
  return <div className={`space-y-3 text-sm text-ink ${className}`}>{blocks}</div>
}

/** Bold (**…**) and red "[To confirm: …]" markers inside one line of text. */
function inline(text: string): ReactNode[] {
  const parts: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|\[To confirm:[^\]]*\])/g
  let last = 0
  for (const match of text.matchAll(pattern)) {
    const at = match.index ?? 0
    if (at > last) parts.push(text.slice(last, at))
    const piece = match[0]
    parts.push(piece.startsWith('**')
      ? <strong key={at}>{piece.slice(2, -2)}</strong>
      : <span key={at} className="rounded bg-red-50 px-1 font-medium text-red-700 ring-1 ring-red-200">{piece}</span>)
    last = at + piece.length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

/** True when the text still has a "[To confirm: …]" point in it. */
export const hasOpenPoints = (body: string) => /\[To confirm:/.test(body)

/** The red notice shown above any version still waiting for a lawyer's review. */
export function LegalReviewWarning({ audience = 'staff' }: { audience?: 'staff' | 'member' }) {
  return <RedWarning>
    {audience === 'member'
      ? 'This is a working draft. It has not yet been reviewed by a lawyer and may change before it is final.'
      : 'Working draft, not yet reviewed by a lawyer. Points marked "To confirm" still need a decision. It applies as written until a reviewed version is published.'}
  </RedWarning>
}
