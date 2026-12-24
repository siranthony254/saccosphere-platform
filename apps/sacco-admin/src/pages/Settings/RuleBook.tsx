import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RuleBookView, RuleChangeHistory } from '@saccosphere/ui'
import { rulebook } from '@saccosphere/api-client'
import { useCapabilities } from '../../hooks/useCapabilities'
import { defaultTerms } from '@saccosphere/schemas'

export function RuleBook() {
  const cache = useQueryClient()
  const access = useCapabilities()
  const canManage = access.hasAdminPermission('RULEBOOK_MANAGE')
  const terms = access.data?.terms ?? defaultTerms
  const book = useQuery({ queryKey: ['rulebook'], queryFn: rulebook.rules, retry: false })
  const history = useQuery({ queryKey: ['rulebook', 'history'], queryFn: rulebook.history, retry: false })
  return <section className="grid gap-6 p-6">
    {book.isLoading && <p>Loading the rule book…</p>}
    {book.error && <p role="alert">{book.error.message}</p>}
    {book.data && <RuleBookView
      title="Rule book"
      intro={<>
        <p>These values decide how the system behaves for your {terms.organisation}: notice periods, complaint deadlines and loan limits.</p>
        <p>You can make a legal rule stricter, never looser. {canManage ? '' : 'Your role can view these rules but not change them.'}</p>
      </>}
      asOf={book.data.as_of}
      groups={book.data.groups}
      mode="SACCO"
      onSubmit={async (code, body) => {
        const result = await rulebook.change(code, body)
        await cache.invalidateQueries({ queryKey: ['rulebook'] })
        return result
      }}
    />}
    <section className="grid gap-2">
      <h2 className="text-base font-semibold">Change history</h2>
      {history.error && <p role="alert">{history.error.message}</p>}
      {history.data && <RuleChangeHistory rows={history.data} />}
    </section>
  </section>
}
