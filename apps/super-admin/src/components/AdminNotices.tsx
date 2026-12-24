import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { adminNotices, type AdminNotice } from '@saccosphere/api-client'

// Polls unread notices and pops new ones, so a change made in the other
// portal (for example a country rule change) shows up here within a minute.
export function AdminNotices() {
  const navigate = useNavigate()
  const cache = useQueryClient()
  const [open, setOpen] = useState(false)
  const seen = useRef<Set<string> | null>(null)
  const query = useQuery({ queryKey: ['admin-notices'], queryFn: adminNotices.unread, refetchInterval: 60_000, retry: false })
  const done = () => cache.invalidateQueries({ queryKey: ['admin-notices'] })
  const read = useMutation({ mutationFn: adminNotices.read, onSuccess: done })
  const readAll = useMutation({ mutationFn: adminNotices.readAll, onSuccess: done })
  const items = query.data ?? []

  useEffect(() => {
    if (!query.data) return
    if (seen.current === null) { seen.current = new Set(query.data.map(n => n.id)); return }
    for (const n of query.data) {
      if (seen.current.has(n.id)) continue
      seen.current.add(n.id)
      toast(`${n.title}: ${n.message}`, { duration: 8000 })
    }
  }, [query.data])

  const openNotice = (n: AdminNotice) => {
    read.mutate(n.id)
    setOpen(false)
    if (n.action_url && /^\/[a-z0-9/-]*$/i.test(n.action_url)) navigate(n.action_url)
  }
  if (!items.length) return null
  return <div className="relative border-b border-sky-200 bg-sky-50 px-5 py-2 text-sm text-sky-900">
    <button type="button" className="font-semibold underline" onClick={() => setOpen(!open)} aria-expanded={open}>
      {items.length} new update{items.length === 1 ? '' : 's'}
    </button>
    {open && <div className="absolute z-20 mt-2 w-[28rem] max-h-96 overflow-auto rounded-lg border bg-white p-3 shadow-lg text-gray-900">
      {items.map(n => <button key={n.id} type="button" className="block w-full text-left border-b py-2" onClick={() => openNotice(n)}>
        <strong className="block">{n.title}</strong>
        <span className="block text-xs">{n.message}</span>
        <span className="block text-[10px] text-gray-500">{new Date(n.created_at).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })}</span>
      </button>)}
      <button type="button" className="mt-2 underline text-xs" disabled={readAll.isPending} onClick={() => readAll.mutate()}>Mark all as read</button>
    </div>}
  </div>
}
