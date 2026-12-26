import { useState } from 'react'
import { useMembers } from '../../hooks/useMembers'

// One member search-and-pick box for every page. The search is SACCO-scoped by
// useMembers, and every id handed back is a membership id, not a user id.
//
// Two ways to use it:
//   <MemberPicker value={id} onChange={setId} />                 (just the id)
//   <MemberPicker selected={member} setSelected={setMember} />   (id, number and label)
// Pass search/setSearch only when the page needs to clear or read the text.

export type PickedMember = { id: string; memberNumber: string; label: string }

type Common = {
  label?: string
  placeholder?: string
  search?: string
  setSearch?: (v: string) => void
  className?: string
}
type ById = Common & { value: string; onChange: (id: string) => void; selected?: never; setSelected?: never }
type ByMember = Common & {
  selected: PickedMember | null
  setSelected: (v: PickedMember | null) => void
  value?: never
  onChange?: never
}

export function pickedFrom(m: { id: string; first_name?: string; last_name?: string; member_number?: string }): PickedMember {
  const number = m.member_number ?? ''
  return { id: m.id, memberNumber: number, label: `${m.first_name ?? ''} ${m.last_name ?? ''} · ${number}`.trim() }
}

export function MemberPicker(props: ById | ByMember) {
  const [ownSearch, setOwnSearch] = useState('')
  const [pickedLabel, setPickedLabel] = useState('')
  const search = props.search ?? ownSearch
  const setSearch = props.setSearch ?? setOwnSearch
  const { data } = useMembers({ search: search || undefined })

  const byMember = 'setSelected' in props && !!props.setSelected
  const chosenLabel = byMember ? props.selected?.label ?? '' : props.value ? pickedLabel || 'Member selected' : ''
  const chosen = byMember ? !!props.selected : !!props.value

  const pick = (m: any) => {
    const picked = pickedFrom(m)
    if (byMember) {
      (props as ByMember).setSelected(picked)
    } else {
      setPickedLabel(picked.label)
      ;(props as ById).onChange(picked.id)
    }
  }
  const clear = () => {
    setPickedLabel('')
    if (byMember) (props as ByMember).setSelected(null)
    else (props as ById).onChange('')
  }
  const results = data?.results ?? []

  return (
    <div className={props.className}>
      {props.label && <label className="text-ink-muted mb-1 block">{props.label}</label>}
      <input
        type="text"
        placeholder={props.placeholder ?? 'Search by name or member number'}
        value={chosen ? '' : search}
        onChange={(e) => { setSearch(e.target.value); if (chosen) clear() }}
        className="w-full p-2 border rounded bg-white"
        disabled={chosen}
      />
      {chosen ? (
        <div className="mt-1 flex items-center justify-between bg-surface-2 rounded px-2 py-1">
          <span className="text-ink font-medium">{chosenLabel}</span>
          <button type="button" onClick={clear} className="text-violet-700 font-semibold">Change</button>
        </div>
      ) : search && results.length > 0 ? (
        <div className="mt-1 space-y-1 max-h-28 overflow-y-auto">
          {results.map((m: any) => (
            <button
              type="button"
              key={m.id}
              onClick={() => pick(m)}
              className="w-full text-left px-2 py-1 bg-surface-2 hover:bg-surface-1 rounded"
            >
              {m.first_name} {m.last_name} · {m.member_number}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
