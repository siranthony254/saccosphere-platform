import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { WorkflowForm, field } from '../../components/ui/WorkflowForm'
import { MembershipPicker } from '../../components/ui/MembershipPicker'
const t = api.transport
export function FleetRoutes() {
  const routes = useQuery({ queryKey: ['fleet-routes'], queryFn: () => t.getRoutes() })
  const termini = useQuery({ queryKey: ['fleet-termini'], queryFn: () => t.getTermini() })
  return (
    <section className="space-y-2 text-xs">
      <h3>Routes and termini</h3>
      {(routes.isError || termini.isError) && (
        <p role="alert">Route register incomplete. Refresh to retry.</p>
      )}
      {routes.data?.map((r) => (
        <p key={r.id}>
          {r.name} · {r.description} ·{' '}
          {termini.data
            ?.filter((a) => a.route === r.id)
            .map((a) => a.name)
            .join(', ')}
        </p>
      ))}
      <WorkflowForm
        label="Add route"
        submit={(d) => t.createRoute({ name: field(d, 'name'), description: field(d, 'description') })}
        refresh={() => routes.refetch()}
      >
        <label>
          Route
          <input required name="name" maxLength={150} />
        </label>
        <label>
          Description
          <input name="description" />
        </label>
      </WorkflowForm>
      <WorkflowForm
        label="Add terminus"
        submit={(d) => t.createTerminus({ route: Number(field(d, 'route')), name: field(d, 'name') })}
        refresh={() => termini.refetch()}
      >
        <label>
          Route
          <select required name="route">
            <option value="">Select route</option>
            {routes.data
              ?.filter((r) => r.is_active)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Terminus
          <input name="name" required maxLength={150} />
        </label>
      </WorkflowForm>
    </section>
  )
}

export function FleetCompliance({ vehicles }: { vehicles: { id: string; plate: string }[] }) {
  const cache = useQueryClient()
  const licence = useQuery({ queryKey: ['operator-licence'], queryFn: () => t.getOperatorLicence() })
  const refresh = () => cache.invalidateQueries({ queryKey: ['transport-compliance-calendar'] })
  return (
    <>
      {licence.isError ? (
        <p role="alert">Licence unavailable.</p>
      ) : (
        licence.isSuccess && (
          <WorkflowForm
            key={licence.dataUpdatedAt}
            label={licence.data ? 'Update operator licence' : 'Register operator licence'}
            submit={(d) => {
              const issued_on = field(d, 'issue'),
                expires_on = field(d, 'expires')
              if (issued_on > expires_on) throw new Error('Expiry must follow the issue date.')
              return t.createOperatorLicence({ licence_number: field(d, 'number'), issued_on, expires_on })
            }}
            refresh={() => Promise.all([licence.refetch(), refresh()])}
          >
            <label>
              Operator licence
              <input name="number" required defaultValue={licence.data?.licence_number} />
            </label>
            <label>
              Issued
              <input name="issue" type="date" required defaultValue={licence.data?.issued_on ?? ''} />
            </label>
            <label>
              Expires
              <input name="expires" type="date" required defaultValue={licence.data?.expires_on ?? ''} />
            </label>
          </WorkflowForm>
        )
      )}
      <WorkflowForm
        label="Upload vehicle document"
        refresh={refresh}
        submit={(d) =>
          t.addVehicleDocument(field(d, 'id'), field(d, 'type'), d.get('file') as File, field(d, 'expires'))
        }
      >
        <label>
          Vehicle
          <select name="id" required>
            <option value="">Choose plate</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate}
              </option>
            ))}
          </select>
        </label>
        <DocumentFields
          types={[
            'ROAD_SERVICE_LICENCE',
            'PSV_LICENCE',
            'INSPECTION_CERTIFICATE',
            'INSURANCE',
            'SPEED_GOVERNOR_CERTIFICATE',
          ]}
          required
        />
      </WorkflowForm>
    </>
  )
}
function DocumentFields({ types, required }: { types: string[]; required?: boolean }) {
  return (
    <>
      <label>
        Document
        <select name="type" required>
          <option value="">Choose type</option>
          {types.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label>
        File
        <input type="file" name="file" required />
      </label>
      <label>
        Expiry
        <input type="date" name="expires" required={required} />
      </label>
    </>
  )
}
export function CrewDocuments({ crew }: { crew: { id: string; full_name: string }[] }) {
  return (
    <WorkflowForm
      label="Upload crew document"
      submit={(d) =>
        t.addCrewDocument(field(d, 'id'), field(d, 'type'), d.get('file') as File, field(d, 'expires'))
      }
    >
      <label>
        Crew
        <select required name="id">
          <option value="">Choose crew member</option>
          {crew.map((c) => (
            <option value={c.id} key={c.id}>
              {c.full_name}
            </option>
          ))}
        </select>
      </label>
      <DocumentFields types={['CONTRACT', 'LICENCE_SCAN', 'PSV_BADGE_SCAN', 'OTHER']} />
    </WorkflowForm>
  )
}
export function Riders() {
  const [member, setMember] = useState('')
  const list = useQuery({ queryKey: ['boda-riders'], queryFn: () => t.getBodaRiders() })
  return (
    <section className="space-y-2 text-xs">
      <WorkflowForm
        label="Register rider"
        submit={(d) => {
          d.set('membership', member)
          if (!(d.get('training_certificate') as File)?.size) d.delete('training_certificate')
          return t.registerBodaRider(d)
        }}
        refresh={() => {
          setMember('')
          return list.refetch()
        }}
      >
        <MembershipPicker value={member} onChange={setMember} required />
        <label>
          GPS tracker
          <input name="gps_tracker_id" />
        </label>
        <label>
          County registration
          <input name="county_registration" />
        </label>
        <label>
          Training certificate
          <input type="file" name="training_certificate" />
        </label>
      </WorkflowForm>
      {list.isError
        ? 'Rider list unavailable.'
        : list.data?.map((r) => (
            <p key={r.membership}>
              {r.membership} · {r.county_registration} · {r.gps_tracker_id}
            </p>
          ))}
    </section>
  )
}
export function SchedulePreview() {
  const [rows, setRows] = useState<Record<string, string | number>[]>([])
  return (
    <div>
      <WorkflowForm
        label="Preview daily or weekly schedule"
        submit={async (d) => {
          setRows([])
          setRows(await t.getShortCycleSchedulePreview(field(d, 'loan')))
        }}
      >
        <label>
          Loan ID
          <input name="loan" required onChange={() => setRows([])} />
        </label>
      </WorkflowForm>
      {!!rows.length && (
        <div className="max-h-64 overflow-auto">
          <table className="text-xs">
            <thead>
              <tr>
                {Object.keys(rows[0]).map((k) => (
                  <th key={k}>{k.replace(/_/g, ' ')}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {Object.keys(rows[0]).map((k) => (
                    <td className="p-2" key={k}>
                      {row[k]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
