import { useQuery } from '@tanstack/react-query'
import { api, getSaccoId } from '@saccosphere/api-client'
import { WorkflowForm, field } from '../../components/ui/WorkflowForm'

export function DataTape({
  template: t,
}: {
  template: { name: string; code: string; status: string; description: string }
}) {
  const check = useQuery({
    queryKey: ['data-tape-check', getSaccoId(), t.code],
    queryFn: () => api.lending.getDataTapeCompleteness(t.code),
  })
  const report = check.data
  return (
    <section className="space-y-2 rounded border p-3 text-xs">
      <h3 className="font-semibold">
        {t.name} · {t.status}
      </h3>
      <p>{t.description}</p>
      <p>Includes disbursed, active and defaulted loans.</p>
      <button className="underline" onClick={() => check.refetch()}>
        Refresh completeness
      </button>
      {check.isError ? (
        <p role="alert">Could not verify completeness.</p>
      ) : (
        report && (
          <>
            <p>
              {report.complete_rows} of {report.rows} complete ·{' '}
              {report.percent_complete == null ? 'No loans' : report.percent_complete + '%'}
            </p>
            <details>
              <summary>Missing fields</summary>
              {report.columns
                .filter((c) => c.missing)
                .map((c) => (
                  <p key={c.header}>
                    {c.header} · {c.missing} missing {c.required && '(required)'}
                  </p>
                ))}
              {report.incomplete_rows.map((r) => (
                <p key={r.loan_id}>
                  {r.loan_id} · {r.missing_required.join(', ')}
                </p>
              ))}
              {report.rows - report.complete_rows > report.incomplete_rows.length && (
                <p>Only the first 500 incomplete loans are shown.</p>
              )}
            </details>
            <WorkflowForm
              label="Download data tape"
              disabled={check.isFetching}
              submit={async (d) => {
                const format = field(d, 'format') === 'xlsx' ? 'xlsx' : 'csv'
                const blob = await api.lending.exportDataTape(t.code, format)
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url
                a.download = t.code + '.' + format
                a.click()
                setTimeout(() => URL.revokeObjectURL(url), 1000)
                return 'Download started.'
              }}
            >
              <label>
                File format
                <select name="format">
                  <option value="csv">CSV</option>
                  <option value="xlsx">XLSX</option>
                </select>
              </label>
            </WorkflowForm>
          </>
        )
      )}
    </section>
  )
}
