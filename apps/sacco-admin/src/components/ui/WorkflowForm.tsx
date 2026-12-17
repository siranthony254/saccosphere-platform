import { useState, type ReactNode } from 'react'
import { useMutation } from '@tanstack/react-query'

export const field = (data: FormData, key: string) => String(data.get(key) ?? '').trim()
export const iso = (data: FormData, key: string) =>
  field(data, key) ? new Date(field(data, key)).toISOString() : undefined

export function WorkflowForm({
  label,
  children,
  submit,
  refresh,
  confirmText,
  disabled,
}: {
  label: string
  children?: ReactNode
  submit: (data: FormData) => Promise<unknown>
  refresh?: () => unknown
  confirmText?: string
  disabled?: boolean
}) {
  const [notice, setNotice] = useState('')
  const action = useMutation({
    mutationFn: submit,
    onSuccess: async (result) => {
      const pending =
        result && typeof result === 'object' && 'approval_request_id' in result && result.approval_request_id
      setNotice(
        pending
          ? 'Submitted for approval · ' + pending
          : typeof result === 'string'
            ? result
            : 'Request accepted.'
      )
      await refresh?.()
    },
  })
  return (
    <form
      className="space-y-2 rounded-lg border border-surface-3 bg-white p-3 text-xs [&_input]:border [&_select]:border [&_textarea]:border [&_input]:p-2 [&_select]:p-2 [&_textarea]:p-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (disabled || action.isPending || (confirmText && !window.confirm(confirmText))) return
        setNotice('')
        action.mutate(new FormData(event.currentTarget))
      }}
    >
      <fieldset
        disabled={action.isPending || disabled}
        className="flex flex-wrap items-end gap-2 [&_label]:grid [&_label]:gap-1"
      >
        {children}
        <button
          type="submit"
          className="rounded bg-violet-600 px-3 py-2 font-semibold text-white disabled:opacity-50"
        >
          {action.isPending ? 'Sending…' : label}
        </button>
      </fieldset>
      {action.isError && (
        <p role="alert" className="text-red-700">
          {action.error.message || 'Request failed. Check the record before retrying.'}
        </p>
      )}
      {notice && (
        <p role="status" className="text-ink">
          {notice}
        </p>
      )}
    </form>
  )
}
