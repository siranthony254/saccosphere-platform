import { useQuery } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { WorkflowForm, field } from '../../components/ui/WorkflowForm'
import { LoadingBlock } from '@saccosphere/ui'

const types: Record<string, string[]> = {
  VEHICLE: [
    'LOGBOOK',
    'ROAD_SERVICE_LICENCE',
    'PSV_LICENCE',
    'INSPECTION_CERTIFICATE',
    'INSURANCE',
    'SPEED_GOVERNOR_CERTIFICATE',
  ],
  PROPERTY: ['TITLE_DEED'],
  DEVICE: ['DEVICE_WARRANTY', 'DEVICE_INSURANCE'],
}

export function AssetDocuments({
  asset,
}: {
  asset: { id: string; identifier: string; asset_class: string }
}) {
  const docs = useQuery({
    queryKey: ['asset-documents', asset.id],
    queryFn: () => api.lending.getDocuments(asset.id),
  })
  const choices = ['GENERAL', 'PROOF_OF_OWNERSHIP', 'PURCHASE_INVOICE', ...(types[asset.asset_class] ?? [])]
  return (
    <section className="space-y-2">
      <h3 className="font-bold">Documents for {asset.identifier}</h3>
      {docs.isError ? (
        <p role="alert">Could not load documents.</p>
      ) : docs.isLoading ? (
        <LoadingBlock />
      ) : !docs.data?.length ? (
        'No documents uploaded.'
      ) : (
        docs.data.map((doc) => (
          <p key={doc.id}>
            <a href={doc.file} target="_blank" rel="noreferrer" className="underline">
              {doc.document_type}
            </a>
            {doc.issued_on && ' · issued ' + doc.issued_on}
            {doc.expires_on && ' · expires ' + doc.expires_on}
          </p>
        ))
      )}
      <WorkflowForm
        label="Upload document"
        submit={(d) =>
          api.lending.addDocument(
            asset.id,
            field(d, 'type'),
            d.get('file') as File,
            field(d, 'expiry'),
            field(d, 'issue')
          )
        }
        refresh={() => docs.refetch()}
      >
        <label>
          Document type
          <select required name="type">
            <option value="">Select type</option>
            {choices.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          File
          <input name="file" type="file" accept=".jpg,.jpeg,.png,.pdf" required />
        </label>
        <label>
          Issue date
          <input type="date" name="issue" />
        </label>
        <label>
          Expiry date
          <input type="date" name="expiry" />
        </label>
      </WorkflowForm>
    </section>
  )
}
