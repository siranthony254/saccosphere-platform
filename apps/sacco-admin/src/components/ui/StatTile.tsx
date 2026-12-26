// A small figure box for page summaries. `tone` marks a figure that needs
// attention (bad) or the one that matters most (strong).
export function StatTile({ title, value, note, tone }: {
  title: string
  value: string
  note?: string
  tone?: 'bad' | 'strong'
}) {
  const look = tone === 'bad' ? 'border-red-300 bg-red-50' : tone === 'strong' ? 'border-violet-300 bg-violet-50' : 'bg-white'
  return <div className={'rounded border p-4 ' + look}>
    <p className="text-xs text-ink-muted">{title}</p>
    <p className="text-lg font-semibold">{value}</p>
    {note && <p className="text-xs text-ink-muted">{note}</p>}
  </div>
}
