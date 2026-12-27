import { Link } from 'react-router-dom'
import { usePermission, useFeature } from '../../hooks/useCapabilities'
import { settingsForm } from '../../hooks/settingsForm'
import { useState, useEffect } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { SupportContactForm, ThemePicker, InfoTip } from '@saccosphere/ui'
import { StepUpModal } from '../../components/auth/StepUpModal'
import { toast } from 'react-hot-toast'
import { useSaccoSettings } from '../../hooks/useSaccoSettings'
import { useReminderPolicy } from '../../hooks/useCollections'
import { useAuthStore } from '../../store/useAuthStore'
import {
  useMemberFieldDefinitions,
  useCreateMemberFieldDefinition,
  useDeleteMemberFieldDefinition,
} from '../../hooks/useMemberFields'
import {
  useSavingsTypesList,
  useCreateSavingsType,
  useUpdateSavingsType,
  useDeleteSavingsType,
} from '../../hooks/useSavingsTypes'
import { usePaymentConfigSubmissions, useSubmitPaymentConfig } from '../../hooks/usePaymentConfig'
import {
  useLoanTypesList,
  useCreateLoanType,
  useUpdateLoanType,
  useDeleteLoanType,
} from '../../hooks/useLoanTypes'
import { api } from '@saccosphere/api-client'
import { currencyCode } from '@saccosphere/config'
import { availableApis } from '@saccosphere/schemas'
import { AddOnsCard } from './AddOns'

// FILE is intentionally excluded: the backend rejects creating a FILE-type
// field outright (there's no upload path for a custom-field answer to ever
// carry a file) - offering it here would just produce a confusing 400 on
// save. Use a document upload requirement for file-based needs instead.
const FIELD_TYPES = ['TEXT', 'NUMBER', 'DATE', 'SELECT', 'BOOLEAN'] as const

// SavingsType.name is a Django `choices` field on the backend - not free
// text - restricted to exactly these three values. The member-app
// dashboard's BOSA/FOSA/share-capital breakdown matches on this exact
// string, so anything else the backend would accept silently (or reject)
// makes this dropdown, not a text box with a "type this exactly" placeholder,
// the only safe way to set it.
const SAVINGS_TYPE_NAMES = ['BOSA', 'FOSA', 'SHARE_CAPITAL'] as const

const EMPTY_ST = {
  name: SAVINGS_TYPE_NAMES[0] as string,
  description: '',
  interest_rate: '',
  minimum_contribution: '',
  is_active: true,
  allows_multiple_accounts: false,
}

const SETTINGS_FIELDS = {
  min_loan_amount: 'Minimum loan amount',
  max_loan_amount: 'Maximum loan amount',
  loan_multiplier: 'Loan multiplier',
  registration_fee: 'Registration fee',
  monthly_contribution_amount: 'Monthly contribution',
  minimum_age: 'Minimum age',
  minimum_share_capital: 'Minimum share capital',
  contribution_day: 'Contribution day',
  guarantor_type_allowed: 'Guarantor types',
  sms_daily_limit: 'SMS daily limit',
} as const

function SupportContactCard() {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const queryKey = ['sacco-support-contact', user?.sacco_id]
  const query = useQuery({ queryKey, queryFn: () => api.support.getSaccoContact(), enabled: !!user?.sacco_id })

  return (
    <div className="bg-white border border-[#e5ede9] rounded-[10px] p-5 mt-5">
      <div className="font-semibold text-sm text-ink mb-1 border-b border-surface-3 pb-3">Member support contacts</div>
      <p className="text-xs text-ink-muted my-3">
        How your members reach you for help. Shown on the Support page in the member app. Changing these does not change
        where your SaccoSphere invoices are sent.
      </p>
      <SupportContactForm
        contact={query.data}
        isLoading={query.isLoading}
        loadError={query.isError}
        onRetry={() => query.refetch()}
        onSave={async (values) => {
          queryClient.setQueryData(queryKey, await api.support.updateSaccoContact(values))
        }}
      />
    </div>
  )
}

function SavingsTypesCard() {
  const { user } = useAuthStore()
  const saccoId = user?.sacco_id ?? undefined
  const { data: types, isLoading, error } = useSavingsTypesList(saccoId)
  const create = useCreateSavingsType()
  const update = useUpdateSavingsType()
  const remove = useDeleteSavingsType()

  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ ...EMPTY_ST })
  const [formError, setFormError] = useState<string | null>(null)

  const reset = () => {
    setEditingId(null)
    setForm({ ...EMPTY_ST })
    setFormError(null)
  }

  const startEdit = (t: {
    id: string
    name: string
    description: string
    interest_rate: number
    minimum_contribution: number
    is_active: boolean
    allows_multiple_accounts: boolean
  }) => {
    setEditingId(t.id)
    setFormError(null)
    setForm({
      name: t.name,
      description: t.description,
      interest_rate: String(t.interest_rate ?? ''),
      minimum_contribution: String(t.minimum_contribution ?? ''),
      is_active: t.is_active,
      allows_multiple_accounts: t.allows_multiple_accounts,
    })
  }

  const handleSubmit = () => {
    setFormError(null)
    if (!form.name.trim()) {
      setFormError('Name is required.')
      return
    }
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      interest_rate: Number(form.interest_rate || 0),
      minimum_contribution: Number(form.minimum_contribution || 0),
      is_active: form.is_active,
      allows_multiple_accounts: form.allows_multiple_accounts,
    }
    const onError = (err: any) => {
      // This specific licence-gate rule comes back nested
      // (response.data.errors.error_code[0]), not the flat top-level
      // error_code other endpoints use — check both shapes rather than
      // showing the raw code string.
      const errorCode = err?.code ?? err?.fields?.error_code?.[0]
      if (errorCode === 'WITHDRAWABLE_REQUIRES_DT_LICENCE') {
        setFormError('FOSA (withdrawable) savings products require a DT (deposit-taking) SASRA licence. Contact platform support if this SACCO should be licensed as DT.')
        return
      }
      setFormError(err?.message || 'Save failed.')
    }
    if (editingId) {
      update.mutate({ id: editingId, data: payload }, { onSuccess: reset, onError })
    } else {
      create.mutate(payload, { onSuccess: reset, onError })
    }
  }

  const busy = create.isPending || update.isPending

  return (
    <div className="bg-white border border-[#e5ede9] rounded-[10px] p-5 mt-5">
      <div className="font-semibold text-sm text-ink mb-1 border-b border-surface-3 pb-3">Savings products</div>
      <p className="text-xs text-ink-muted mb-4">
        The savings account types members can hold in this SACCO (BOSA, FOSA, etc.), with their
        interest rate and minimum contribution.
      </p>

      {isLoading ? (
        <div className="text-sm text-ink-muted py-2">Loading savings products…</div>
      ) : error ? (
        <div className="text-sm text-red-600 py-2">
          Failed to load savings products{(error as { status?: number })?.status === 403 ? ' (SACCO-admin role required).' : '.'}
        </div>
      ) : (types ?? []).length === 0 ? (
        <div className="text-sm text-ink-muted py-2">No savings products defined.</div>
      ) : (
        <div className="space-y-2 mb-4">
          {(types ?? []).map(t => (
            <div key={t.id} className="flex items-center justify-between px-3 py-2 bg-surface-2 rounded-lg">
              <div>
                <span className="text-sm font-medium text-ink">{t.name}</span>
                {!t.is_active && <span className="ml-2 text-[10px] text-ink-faint">inactive</span>}
                {t.allows_multiple_accounts && (
                  <span className="ml-1.5 text-[10px] text-violet-700">multi-account</span>
                )}
                <span className="ml-2 text-[10px] text-ink-faint">
                  {t.interest_rate}% · min {currencyCode()} {Number(t.minimum_contribution).toLocaleString()}
                </span>
                {t.description && <div className="text-[10px] text-ink-faint mt-0.5">{t.description}</div>}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  onClick={() => update.mutate(
                    { id: t.id, data: { is_active: !t.is_active } },
                    {
                      onError: (err: any) => {
                        const errorCode = err?.code ?? err?.fields?.error_code?.[0]
                        toast.error(
                          errorCode === 'WITHDRAWABLE_REQUIRES_DT_LICENCE'
                            ? 'FOSA (withdrawable) savings products require a DT (deposit-taking) SASRA licence.'
                            : err?.message || 'Failed to update savings product.'
                        )
                      },
                    }
                  )}
                  disabled={update.isPending}
                  className="text-[11px] text-ink-muted hover:text-ink font-medium disabled:opacity-50"
                >
                  {t.is_active ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  onClick={() => startEdit(t)}
                  className="text-[11px] text-violet-700 hover:text-violet-800 font-medium"
                >
                  Edit
                </button>
                <button
                  onClick={() => remove.mutate(t.id)}
                  disabled={remove.isPending}
                  className="text-[11px] text-red-600 hover:text-red-700 font-medium disabled:opacity-50"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="border-t border-surface-3 pt-4">
        <div className="text-xs font-semibold text-ink mb-2">
          {editingId ? 'Edit savings product' : 'Add a savings product'}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-ink-muted mb-1 block">Name</label>
            <select
              className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm bg-white focus:ring-2 focus:ring-violet-500 focus:outline-none"
              value={form.name}
              onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
            >
              {SAVINGS_TYPE_NAMES.map(n => (
                <option key={n} value={n}>{n === 'SHARE_CAPITAL' ? 'Share capital' : n}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-ink-muted mb-1 block">Description</label>
            <input
              className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
              value={form.description}
              onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
              placeholder="Optional"
            />
          </div>
          <div>
            <label className="text-xs text-ink-muted mb-1 block">Interest rate (%)</label>
            <input
              type="number"
              className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
              value={form.interest_rate}
              onChange={e => setForm(p => ({ ...p, interest_rate: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs text-ink-muted mb-1 block">Minimum contribution ({currencyCode()})</label>
            <input
              type="number"
              className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
              value={form.minimum_contribution}
              onChange={e => setForm(p => ({ ...p, minimum_contribution: e.target.value }))}
            />
          </div>
        </div>
        <div className="flex items-center gap-5 mt-3">
          <label className="flex items-center gap-1.5 text-xs text-ink-muted">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={e => setForm(p => ({ ...p, is_active: e.target.checked }))}
            />
            Active
          </label>
          <label className="flex items-center gap-1.5 text-xs text-ink-muted">
            <input
              type="checkbox"
              checked={form.allows_multiple_accounts}
              onChange={e => setForm(p => ({ ...p, allows_multiple_accounts: e.target.checked }))}
            />
            Allow multiple accounts per member
          </label>
        </div>

        {formError && <p className="text-[11px] text-red-600 mt-2">{formError}</p>}

        <div className="flex items-center gap-2 mt-3">
          <button
            onClick={handleSubmit}
            disabled={busy}
            className="px-5 py-2 rounded-lg border-none bg-violet-600 text-white text-sm font-semibold cursor-pointer hover:bg-violet-700 transition-colors disabled:opacity-60"
          >
            {busy ? 'Saving…' : editingId ? 'Save changes' : 'Add product'}
          </button>
          {editingId && (
            <button onClick={reset} className="text-[11px] text-ink-muted hover:text-ink">
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

const EMPTY_LT = {
  name: '',
  description: '',
  interest_rate: '',
  max_term_months: '',
  min_amount: '',
  max_amount: '',
  requires_guarantors: false,
  min_guarantors: '',
  is_active: true,
  salary_advance: false,
  pays_into_fosa: false,
}

function LoanTypesCard() {
  const { user } = useAuthStore()
  const saccoId = user?.sacco_id ?? undefined
  const { data: types, isLoading, error } = useLoanTypesList(saccoId)
  const create = useCreateLoanType()
  const update = useUpdateLoanType()
  const remove = useDeleteLoanType()
  // F-29: salary advances and FOSA payouts are only for deposit-taking SACCOs.
  const advances = useFeature('SALARY_ADVANCES').enabled

  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ ...EMPTY_LT })
  const [formError, setFormError] = useState<string | null>(null)

  const reset = () => {
    setEditingId(null)
    setForm({ ...EMPTY_LT })
    setFormError(null)
  }

  const startEdit = (t: {
    id: string
    name: string
    description: string
    interest_rate: number
    max_term_months: number
    min_amount: number
    max_amount: number
    requires_guarantors: boolean
    min_guarantors: number
    is_active: boolean
    salary_advance: boolean
    pays_into_fosa: boolean
  }) => {
    setEditingId(t.id)
    setFormError(null)
    setForm({
      name: t.name,
      description: t.description,
      interest_rate: String(t.interest_rate ?? ''),
      max_term_months: String(t.max_term_months ?? ''),
      min_amount: String(t.min_amount ?? ''),
      max_amount: String(t.max_amount ?? ''),
      requires_guarantors: t.requires_guarantors,
      min_guarantors: String(t.min_guarantors ?? ''),
      is_active: t.is_active,
      salary_advance: t.salary_advance,
      pays_into_fosa: t.pays_into_fosa,
    })
  }

  const handleSubmit = () => {
    setFormError(null)
    if (!form.name.trim()) {
      setFormError('Name is required.')
      return
    }
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      interest_rate: Number(form.interest_rate || 0),
      max_term_months: Number(form.max_term_months || 0),
      min_amount: Number(form.min_amount || 0),
      max_amount: Number(form.max_amount || 0),
      requires_guarantors: form.requires_guarantors,
      min_guarantors: form.requires_guarantors ? Number(form.min_guarantors || 1) : 0,
      is_active: form.is_active,
      ...(advances ? { salary_advance: form.salary_advance, pays_into_fosa: form.pays_into_fosa } : {}),
    }
    const onError = (err: any) => setFormError(err?.message || 'Save failed.')
    if (editingId) {
      update.mutate({ id: editingId, data: payload }, { onSuccess: reset, onError })
    } else {
      create.mutate(payload, { onSuccess: reset, onError })
    }
  }

  const busy = create.isPending || update.isPending

  return (
    <div className="bg-white border border-[#e5ede9] rounded-[10px] p-5 mt-5">
      <div className="font-semibold text-sm text-ink mb-1 border-b border-surface-3 pb-3">Loan products</div>
      <p className="text-xs text-ink-muted mb-4">
        The loan products members can apply for in this SACCO, with their interest rate, amount
        range, and term. This is what powers the loan-apply screen in the member app — a SACCO
        with none defined here has nothing for members to apply for.
      </p>

      {isLoading ? (
        <div className="text-sm text-ink-muted py-2">Loading loan products…</div>
      ) : error ? (
        <div className="text-sm text-red-600 py-2">
          Failed to load loan products{(error as { status?: number })?.status === 403 ? ' (SACCO-admin role required).' : '.'}
        </div>
      ) : (types ?? []).length === 0 ? (
        <div className="text-sm text-ink-muted py-2">No loan products defined.</div>
      ) : (
        <div className="space-y-2 mb-4">
          {(types ?? []).map(t => (
            <div key={t.id} className="flex items-center justify-between px-3 py-2 bg-surface-2 rounded-lg">
              <div>
                <span className="text-sm font-medium text-ink">{t.name}</span>
                {!t.is_active && <span className="ml-2 text-[10px] text-ink-faint">inactive</span>}
                {t.requires_guarantors && (
                  <span className="ml-1.5 text-[10px] text-violet-700">{t.min_guarantors} guarantor(s)</span>
                )}
                {t.salary_advance && <span className="ml-1.5 text-[10px] text-violet-700">salary advance</span>}
                {t.pays_into_fosa && <span className="ml-1.5 text-[10px] text-violet-700">paid into FOSA</span>}
                <span className="ml-2 text-[10px] text-ink-faint">
                  {t.interest_rate}% p.a. · {currencyCode()} {Number(t.min_amount).toLocaleString()}–{Number(t.max_amount).toLocaleString()} · up to {t.max_term_months} mo
                </span>
                {t.description && <div className="text-[10px] text-ink-faint mt-0.5">{t.description}</div>}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  onClick={() => update.mutate({ id: t.id, data: { is_active: !t.is_active } })}
                  disabled={update.isPending}
                  className="text-[11px] text-ink-muted hover:text-ink font-medium disabled:opacity-50"
                >
                  {t.is_active ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  onClick={() => startEdit(t)}
                  className="text-[11px] text-violet-700 hover:text-violet-800 font-medium"
                >
                  Edit
                </button>
                <button
                  onClick={() => remove.mutate(t.id)}
                  disabled={remove.isPending}
                  className="text-[11px] text-red-600 hover:text-red-700 font-medium disabled:opacity-50"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="border-t border-surface-3 pt-4">
        <div className="text-xs font-semibold text-ink mb-2">
          {editingId ? 'Edit loan product' : 'Add a loan product'}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-ink-muted mb-1 block">Name</label>
            <input
              className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
              value={form.name}
              onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Development Loan"
            />
          </div>
          <div>
            <label className="text-xs text-ink-muted mb-1 block">Description</label>
            <input
              className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
              value={form.description}
              onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
              placeholder="Optional"
            />
          </div>
          <div>
            <label className="text-xs text-ink-muted mb-1 block">Interest rate (% p.a.)</label>
            <input
              type="number"
              className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
              value={form.interest_rate}
              onChange={e => setForm(p => ({ ...p, interest_rate: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs text-ink-muted mb-1 block">Max term (months)</label>
            <input
              type="number"
              className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
              value={form.max_term_months}
              onChange={e => setForm(p => ({ ...p, max_term_months: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs text-ink-muted mb-1 block">Minimum amount ({currencyCode()})</label>
            <input
              type="number"
              className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
              value={form.min_amount}
              onChange={e => setForm(p => ({ ...p, min_amount: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs text-ink-muted mb-1 block">Maximum amount ({currencyCode()})</label>
            <input
              type="number"
              className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
              value={form.max_amount}
              onChange={e => setForm(p => ({ ...p, max_amount: e.target.value }))}
            />
          </div>
        </div>
        <div className="flex items-center gap-5 mt-3">
          <label className="flex items-center gap-1.5 text-xs text-ink-muted">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={e => setForm(p => ({ ...p, is_active: e.target.checked }))}
            />
            Active
          </label>
          <label className="flex items-center gap-1.5 text-xs text-ink-muted">
            <input
              type="checkbox"
              checked={form.requires_guarantors}
              onChange={e => setForm(p => ({ ...p, requires_guarantors: e.target.checked }))}
            />
            Requires guarantors
          </label>
          {advances && (
            <label className="flex items-center gap-1.5 text-xs text-ink-muted">
              <input
                type="checkbox"
                checked={form.salary_advance}
                onChange={e => setForm(p => ({ ...p, salary_advance: e.target.checked, pays_into_fosa: e.target.checked || p.pays_into_fosa }))}
              />
              Salary advance
            </label>
          )}
          {advances && (
            <label className="flex items-center gap-1.5 text-xs text-ink-muted">
              <input
                type="checkbox"
                checked={form.pays_into_fosa}
                onChange={e => setForm(p => ({ ...p, pays_into_fosa: e.target.checked }))}
              />
              Pay into the member's FOSA account (not M-Pesa)
            </label>
          )}
          {form.requires_guarantors && (
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-ink-muted">Min guarantors</label>
              <input
                type="number"
                min={1}
                className="w-16 p-1.5 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
                value={form.min_guarantors}
                onChange={e => setForm(p => ({ ...p, min_guarantors: e.target.value }))}
              />
            </div>
          )}
        </div>

        {advances && form.salary_advance && (
          <p className="mt-2 rounded border border-red-300 bg-red-50 p-2 text-[11px] text-red-700">
            Only members whose recent salaries came into FOSA can take this, up to a share of those salaries. The share and
            the number of salaries needed are placeholders in the rule book (Salaries) until your credit committee sets them.
            Keep the term short: the instalment is taken from the next salary.
          </p>
        )}
        {formError && <p className="text-[11px] text-red-600 mt-2">{formError}</p>}

        <div className="flex items-center gap-2 mt-3">
          <button
            onClick={handleSubmit}
            disabled={busy}
            className="px-5 py-2 rounded-lg border-none bg-violet-600 text-white text-sm font-semibold cursor-pointer hover:bg-violet-700 transition-colors disabled:opacity-60"
          >
            {busy ? 'Saving…' : editingId ? 'Save changes' : 'Add product'}
          </button>
          {editingId && (
            <button onClick={reset} className="text-[11px] text-ink-muted hover:text-ink">
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

const PAYMENT_STATUS_COPY: Record<string, { label: string; tone: string; help: string }> = {
  PENDING: {
    label: 'Awaiting review',
    tone: 'bg-amber-50 text-amber-700',
    help: 'Submitted — the SaccoSphere team will verify these details before payments go live.',
  },
  VERIFIED: {
    label: 'Verified',
    tone: 'bg-blue-50 text-blue-700',
    help: 'Credentials checked out. Waiting on final approval.',
  },
  VERIFICATION_FAILED: {
    label: 'Verification failed',
    tone: 'bg-red-50 text-red-700',
    help: 'The SaccoSphere team is re-checking these details.',
  },
  APPROVED: {
    label: 'Active',
    tone: 'bg-mint-50 text-mint-700',
    help: 'Approved — members can pay into this SACCO through M-Pesa.',
  },
  REJECTED: {
    label: 'Rejected',
    tone: 'bg-red-50 text-red-700',
    help: 'This submission was rejected. Correct the details below and submit again.',
  },
}

const OPEN_PAYMENT_STATUSES = ['PENDING', 'VERIFIED', 'VERIFICATION_FAILED']

function PaymentSetupCard() {
  const { data: submissions, isLoading, error } = usePaymentConfigSubmissions()
  const submit = useSubmitPaymentConfig()

  const [shortcodeType, setShortcodeType] = useState<'PAYBILL' | 'TILL_NUMBER'>('PAYBILL')
  const [shortcode, setShortcode] = useState('')
  const [passkey, setPasskey] = useState('')
  const [environment, setEnvironment] = useState<'SANDBOX' | 'LIVE'>('SANDBOX')
  const [ownApp, setOwnApp] = useState(false)
  const [consumerKey, setConsumerKey] = useState('')
  const [consumerSecret, setConsumerSecret] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [justSubmitted, setJustSubmitted] = useState(false)

  // Newest first (backend orders by -submitted_at).
  const latest = (submissions ?? [])[0]
  const hasOpenSubmission = !!latest && OPEN_PAYMENT_STATUSES.includes(latest.status)
  const lastApproved = (submissions ?? []).find(s => s.status === 'APPROVED')
  const statusCopy = latest ? PAYMENT_STATUS_COPY[latest.status] : undefined

  const handleSubmit = () => {
    setFormError(null)
    setJustSubmitted(false)
    if (!/^\d{5,10}$/.test(shortcode.trim())) {
      setFormError('Enter your paybill or till number — digits only.')
      return
    }
    if (!passkey.trim()) {
      setFormError('The STK passkey is required.')
      return
    }
    if (ownApp && (!consumerKey.trim() || !consumerSecret.trim())) {
      setFormError('Enter both the consumer key and consumer secret, or turn off "Use my own Daraja app".')
      return
    }
    submit.mutate(
      {
        shortcode_type: shortcodeType,
        shortcode: shortcode.trim(),
        stk_passkey: passkey.trim(),
        environment,
        ...(ownApp ? { daraja_consumer_key: consumerKey.trim(), daraja_consumer_secret: consumerSecret.trim() } : {}),
      },
      {
        onSuccess: () => {
          // Secrets are cleared immediately and never shown again.
          setShortcode('')
          setPasskey('')
          setConsumerKey('')
          setConsumerSecret('')
          setOwnApp(false)
          setJustSubmitted(true)
        },
        onError: (err: any) => setFormError(err?.message || 'Submission failed.'),
      },
    )
  }

  const inputCls =
    'w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none'

  return (
    <div className="bg-white border border-[#e5ede9] rounded-[10px] p-5 mt-5">
      <div className="font-semibold text-sm text-ink mb-1 border-b border-surface-3 pb-3">Payment setup (M-Pesa)</div>
      <p className="text-xs text-ink-muted mb-4">
        Where member contributions and loan repayments are paid. Members' money goes straight into
        your own paybill or till number — SaccoSphere never holds it. Submitted details are checked by
        the SaccoSphere team before payments go live. Billing starts separately, from the go-live date in your signed agreement. The monthly subscription is free for that calendar month.
      </p>

      {isLoading ? (
        <div className="text-sm text-ink-muted py-2">Loading payment setup…</div>
      ) : error ? (
        <div className="text-sm text-red-600 py-2">Failed to load payment setup.</div>
      ) : latest && statusCopy ? (
        <div className="mb-4 rounded-lg bg-surface-2 p-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium text-ink">
              {latest.shortcode_type === 'TILL_NUMBER' ? 'Till' : 'Paybill'} {latest.shortcode}
              <span className="ml-2 text-[10px] text-ink-faint">{latest.environment === 'LIVE' ? 'Live' : 'Sandbox'}</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusCopy.tone}`}>{statusCopy.label}</span>
          </div>
          <p className="text-[11px] text-ink-muted mt-1.5">{statusCopy.help}</p>
          {latest.status === 'REJECTED' && latest.rejection_reason && (
            <p className="text-[11px] text-red-700 mt-1.5">Reason: {latest.rejection_reason}</p>
          )}
          {latest.status !== 'APPROVED' && lastApproved && (
            <p className="text-[10px] text-ink-faint mt-1.5">
              Your previously approved setup ({lastApproved.shortcode}) stays live until this one is approved.
            </p>
          )}
        </div>
      ) : (
        <div className="text-sm text-ink-muted py-2 mb-2">
          No payment setup submitted yet — members can't pay through M-Pesa until one is approved.
        </div>
      )}

      {justSubmitted && (
        <p className="text-[11px] text-mint-700 mb-3">Submitted. Your passkey has been sent securely and won't be shown again.</p>
      )}

      {!isLoading && !hasOpenSubmission && (
        <div className="border-t border-surface-3 pt-4">
          <div className="text-xs font-semibold text-ink mb-2">
            {lastApproved ? 'Update payment details' : 'Submit payment details'}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-ink-muted mb-1 block">Type</label>
              <select className={`${inputCls} bg-white`} value={shortcodeType} onChange={e => setShortcodeType(e.target.value as 'PAYBILL' | 'TILL_NUMBER')}>
                <option value="PAYBILL">Paybill number</option>
                <option value="TILL_NUMBER">Till number</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-ink-muted mb-1 block">Paybill / till number</label>
              <input className={inputCls} value={shortcode} onChange={e => setShortcode(e.target.value)} inputMode="numeric" placeholder="e.g. 174379" />
            </div>
            <div>
              <label className="text-xs text-ink-muted mb-1 block">STK passkey</label>
              <input
                className={inputCls}
                type="password"
                autoComplete="off"
                value={passkey}
                onChange={e => setPasskey(e.target.value)}
                placeholder="From your Safaricom Daraja portal"
              />
            </div>
            <div>
              <label className="text-xs text-ink-muted mb-1 block">Environment</label>
              <select className={`${inputCls} bg-white`} value={environment} onChange={e => setEnvironment(e.target.value as 'SANDBOX' | 'LIVE')}>
                <option value="SANDBOX">Sandbox (testing)</option>
                <option value="LIVE">Live (real money)</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-1.5 text-xs text-ink-muted mt-3">
            <input type="checkbox" checked={ownApp} onChange={e => setOwnApp(e.target.checked)} />
            Use my own Daraja app (advanced — otherwise SaccoSphere's shared app is used)
          </label>
          {ownApp && (
            <div className="grid grid-cols-2 gap-3 mt-2">
              <div>
                <label className="text-xs text-ink-muted mb-1 block">Consumer key</label>
                <input className={inputCls} value={consumerKey} onChange={e => setConsumerKey(e.target.value)} autoComplete="off" />
              </div>
              <div>
                <label className="text-xs text-ink-muted mb-1 block">Consumer secret</label>
                <input className={inputCls} type="password" value={consumerSecret} onChange={e => setConsumerSecret(e.target.value)} autoComplete="off" />
              </div>
            </div>
          )}

          {formError && <p className="text-[11px] text-red-600 mt-2">{formError}</p>}

          <button
            onClick={handleSubmit}
            disabled={submit.isPending}
            className="mt-3 px-5 py-2 rounded-lg border-none bg-violet-600 text-white text-sm font-semibold cursor-pointer hover:bg-violet-700 transition-colors disabled:opacity-60"
          >
            {submit.isPending ? 'Submitting…' : 'Submit for review'}
          </button>
        </div>
      )}
    </div>
  )
}

function ThemeSettingsCard() {
  return (
    <div className="bg-white border border-[#e5ede9] rounded-[10px] p-5 mt-5">
      <div className="font-semibold text-sm text-ink mb-1">Background theme</div>
      <p className="text-xs text-ink-muted mb-4">
        Applies instantly across the whole portal — every screen shares this one setting.
      </p>
      <ThemePicker />
    </div>
  )
}

function MemberFieldsCard() {
  const { data: fields, isLoading, error } = useMemberFieldDefinitions()
  const create = useCreateMemberFieldDefinition()
  const remove = useDeleteMemberFieldDefinition()

  const [label, setLabel] = useState('')
  const [fieldType, setFieldType] = useState<(typeof FIELD_TYPES)[number]>('TEXT')
  const [required, setRequired] = useState(true)
  const [optionsText, setOptionsText] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const handleAdd = () => {
    setFormError(null)
    if (!label.trim()) {
      setFormError('Label is required.')
      return
    }
    const options =
      fieldType === 'SELECT'
        ? optionsText.split(',').map(o => o.trim()).filter(Boolean)
        : null
    if (fieldType === 'SELECT' && (!options || options.length === 0)) {
      setFormError('A SELECT field needs at least one comma-separated option.')
      return
    }
    create.mutate(
      { label: label.trim(), field_type: fieldType, is_required: required, options },
      {
        onSuccess: () => {
          setLabel('')
          setFieldType('TEXT')
          setRequired(true)
          setOptionsText('')
        },
        onError: (err: any) => setFormError(err?.message || 'Failed to add field.'),
      },
    )
  }

  return (
    <div className="bg-white border border-[#e5ede9] rounded-[10px] p-5 mt-5">
      <div className="font-semibold text-sm text-ink mb-1 border-b border-surface-3 pb-3">Custom member fields</div>
      <p className="text-xs text-ink-muted mb-4">
        Extra fields collected on member profiles for this SACCO, in display order.
      </p>

      {isLoading ? (
        <div className="text-sm text-ink-muted py-2">Loading fields…</div>
      ) : error ? (
        <div className="text-sm text-red-600 py-2">Failed to load custom fields.</div>
      ) : (fields ?? []).length === 0 ? (
        <div className="text-sm text-ink-muted py-2">No custom fields defined.</div>
      ) : (
        <div className="space-y-2 mb-4">
          {(fields ?? []).map(f => (
            <div key={f.id} className="flex items-center justify-between px-3 py-2 bg-surface-2 rounded-lg">
              <div>
                <span className="text-sm font-medium text-ink">{f.label}</span>
                <span className="ml-2 text-[10px] font-semibold text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded-full">
                  {f.field_type}
                </span>
                {f.is_required && <span className="ml-1.5 text-[10px] text-amber-700">required</span>}
                {f.field_type === 'SELECT' && f.options && (
                  <span className="ml-2 text-[10px] text-ink-faint">{f.options.join(', ')}</span>
                )}
              </div>
              <button
                onClick={() => remove.mutate(f.id)}
                disabled={remove.isPending}
                className="text-[11px] text-red-600 hover:text-red-700 font-medium disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-[1fr_auto_auto] gap-2 items-end border-t border-surface-3 pt-4">
        <div>
          <label className="text-xs text-ink-muted mb-1 block">New field label</label>
          <input
            className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
            value={label}
            onChange={e => setLabel(e.target.value)}
            placeholder="e.g. Payroll number"
          />
        </div>
        <div>
          <label className="text-xs text-ink-muted mb-1 block">Type</label>
          <select
            className="p-2 border border-[#e5ede9] rounded-lg text-sm bg-white focus:ring-2 focus:ring-violet-500 focus:outline-none"
            value={fieldType}
            onChange={e => setFieldType(e.target.value as (typeof FIELD_TYPES)[number])}
          >
            {FIELD_TYPES.map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-1.5 text-xs text-ink-muted pb-2.5">
          <input type="checkbox" checked={required} onChange={e => setRequired(e.target.checked)} />
          Required
        </label>
      </div>

      {fieldType === 'SELECT' && (
        <input
          className="w-full mt-2 p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
          value={optionsText}
          onChange={e => setOptionsText(e.target.value)}
          placeholder="Comma-separated options, e.g. Permanent, Contract, Casual"
        />
      )}

      {formError && <p className="text-[11px] text-red-600 mt-2">{formError}</p>}

      <button
        onClick={handleAdd}
        disabled={create.isPending}
        className="mt-3 px-5 py-2 rounded-lg border-none bg-violet-600 text-white text-sm font-semibold cursor-pointer hover:bg-violet-700 transition-colors disabled:opacity-60"
      >
        {create.isPending ? 'Adding…' : 'Add field'}
      </button>
    </div>
  )
}

const downloadRecoveryCodes = (codes: string[]) => {
  const blob = new Blob([codes.join('\n') + '\n'], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'saccosphere-recovery-codes.txt'
  a.click()
  URL.revokeObjectURL(url)
}

function StaffMfaSetupCard() {
  const [mfaData, setMfaData] = useState<{ secret: string; otpauth_uri: string } | null>(null)
  const [code, setCode] = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const handleEnroll = async () => {
    setIsLoading(true)
    setStatus(null)
    try {
      // No enrollment_token: an already-authenticated staff account
      // enrolling voluntarily relies on its own Bearer token instead.
      const res = await api.auth.mfaEnroll()
      setMfaData(res)
    } catch (err: any) {
      setStatus({ type: 'error', message: err?.message || 'Failed to initiate MFA enrollment.' })
    } finally {
      setIsLoading(false)
    }
  }

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim()) return
    setIsLoading(true)
    setStatus(null)
    try {
      const result = await api.auth.mfaConfirm(undefined, code.trim())
      setRecoveryCodes(result.recovery_codes)
      setMfaData(null)
      setCode('')
    } catch (err: any) {
      setStatus({ type: 'error', message: err?.message || 'Failed to confirm MFA code.' })
    } finally {
      setIsLoading(false)
    }
  }

  const handleReset = async () => {
    setIsLoading(true)
    setStatus(null)
    try {
      await api.auth.mfaReset()
      setStatus({ type: 'success', message: 'MFA reset successfully.' })
      setMfaData(null)
    } catch (err: any) {
      setStatus({ type: 'error', message: err?.message || 'Failed to reset MFA.' })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="bg-white border border-[#e5ede9] rounded-[10px] p-5 mt-5">
      <div className="font-semibold text-sm text-ink mb-1 border-b border-surface-3 pb-3">Staff 2FA / MFA Security</div>
      <p className="text-xs text-ink-muted mb-4">
        Multi-Factor Authentication (TOTP / Authenticator App) for staff step-up verification on high-value actions (disbursements, reversals, payment settings).
      </p>

      {status && (
        <div className={`p-3 rounded-lg text-xs font-semibold mb-3 ${status.type === 'success' ? 'bg-mint-50 text-mint-800 border border-mint-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
          {status.message}
        </div>
      )}

      {recoveryCodes ? (
        <div className="space-y-3 bg-amber-50 p-4 rounded-xl border border-amber-200">
          <div className="text-xs font-bold text-ink">
            MFA enabled. Save these recovery codes now — they will not be shown again:
          </div>
          <div className="grid grid-cols-2 gap-1 font-mono text-[11px] bg-white p-2 rounded border">
            {recoveryCodes.map((c) => <div key={c}>{c}</div>)}
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => downloadRecoveryCodes(recoveryCodes)}
              className="px-4 py-2 bg-white border border-ink-faint hover:bg-surface-2 text-ink font-semibold text-xs rounded-lg cursor-pointer"
            >
              Download codes (.txt)
            </button>
            <button
              onClick={() => { setRecoveryCodes(null); setStatus({ type: 'success', message: 'MFA is now enabled for your staff account.' }) }}
              className="px-4 py-2 bg-mint-600 hover:bg-mint-700 text-white font-bold text-xs rounded-lg cursor-pointer"
            >
              I've saved these — done
            </button>
          </div>
        </div>
      ) : !mfaData ? (
        <div className="flex gap-3">
          <button
            onClick={handleEnroll}
            disabled={isLoading}
            className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer"
          >
            {isLoading ? 'Loading...' : 'Enroll Authenticator / TOTP'}
          </button>
          <button
            onClick={handleReset}
            disabled={isLoading}
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-ink-muted font-semibold text-xs rounded-lg transition-colors cursor-pointer"
          >
            Reset MFA
          </button>
        </div>
      ) : (
        <div className="space-y-4 bg-surface-2 p-4 rounded-xl border border-ink-faint">
          <div className="text-xs font-bold text-ink">Scan this with your Authenticator app, or add the key below manually (Google Authenticator, Authy, 1Password):</div>

          <div className="flex justify-center bg-white p-3 rounded border">
            <QRCodeSVG value={mfaData.otpauth_uri} size={160} />
          </div>

          <div className="p-2 bg-white rounded font-mono text-xs text-violet-700 font-bold border tracking-wider break-all">
            {mfaData.secret.replace(/(.{4})/g, '$1 ').trim()}
          </div>

          <form onSubmit={handleConfirm} className="flex gap-2 items-center pt-2">
            <input
              type="text"
              placeholder="Enter 6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="p-2 border border-ink-faint rounded-lg text-xs font-mono bg-white"
              required
            />
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2 bg-mint-600 hover:bg-mint-700 text-white font-bold text-xs rounded-lg cursor-pointer"
            >
              {isLoading ? 'Verifying...' : 'Confirm & Activate MFA'}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

// A manual, SACCO-level risk-tightening switch (P07) — while active it
// lowers the M-Pesa withdrawal ceiling and can force a second approval on
// smaller withdrawals too, on top of whatever the SACCO has already
// configured. It only ever tightens, never loosens. Independent of the
// big settings form above (its own save, so flipping it never requires
// touching every numeric field at once).
function HolidayModeCard() {
  const canSave = usePermission('SACCO_SETTINGS_MANAGE')
  const { data, isPending, save } = useSaccoSettings()
  const isActive = Boolean(data?.settings?.holiday_mode_enabled)

  const handleToggle = () => {
    save(
      { holiday_mode_enabled: !isActive },
      {
        onSuccess: () => toast.success(isActive ? 'Holiday mode disabled.' : 'Holiday mode enabled — withdrawal limits are now tightened.'),
        onError: (error: any) => toast.error(error?.message || 'Failed to update holiday mode.'),
      }
    )
  }

  return (
    <div className="bg-white border border-[#e5ede9] rounded-[10px] p-5 mt-5">
      <div className="font-semibold text-sm text-ink mb-1 border-b border-surface-3 pb-3">Holiday / heightened-risk mode</div>
      <p className="text-xs text-ink-muted mb-4">
        A manual switch for high-fraud-risk periods (e.g. a public holiday). While active it lowers the M-Pesa
        withdrawal ceiling and can require a second admin's approval on smaller withdrawals — it only ever
        tightens whatever you've already configured, never loosens it.
      </p>
      <div className="flex items-center justify-between p-4 bg-surface-2 rounded-xl border border-ink-faint">
        <div>
          <div className="text-sm font-bold text-ink">Holiday mode</div>
          <div className="text-xs text-ink-muted">
            Current status:{' '}
            <span className={isActive ? 'font-bold text-amber-700' : 'font-bold text-mint-700'}>
              {isActive ? 'ENABLED — lower limits apply' : 'DISABLED — standard limits apply'}
            </span>
          </div>
        </div>
        <button
          onClick={handleToggle}
          disabled={isPending || !canSave}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer text-white disabled:opacity-50 ${
            isActive ? 'bg-amber-600 hover:bg-amber-700' : 'bg-violet-600 hover:bg-violet-700'
          }`}
        >
          {isPending ? 'Updating...' : isActive ? 'Disable holiday mode' : 'Enable holiday mode'}
        </button>
      </div>
    </div>
  )
}

// The 6 reminder steps are fixed on the backend (a Django choices field) -
// this card can drop a step from the cadence or re-time it, but never add
// a step that isn't one of these six.
const REMINDER_STEPS: { code: string; label: string; defaultOffset: number }[] = [
  { code: 'PRE_DUE_3', label: '3 days before due', defaultOffset: -3 },
  { code: 'DUE', label: 'On the due date', defaultOffset: 0 },
  { code: 'OVERDUE_1', label: '1 day overdue', defaultOffset: 1 },
  { code: 'OVERDUE_7', label: '7 days overdue', defaultOffset: 7 },
  { code: 'OVERDUE_30', label: '30 days overdue', defaultOffset: 30 },
  { code: 'PRE_LISTING', label: 'Before CRB listing', defaultOffset: 25 },
]

function ReminderPolicyCard() {
  const { data, isLoading, error, isSaving, save } = useReminderPolicy()

  const [enabled, setEnabled] = useState<Record<string, boolean>>({})
  const [offsets, setOffsets] = useState<Record<string, string>>({})
  const [quietStart, setQuietStart] = useState('20:00')
  const [quietEnd, setQuietEnd] = useState('07:00')
  const [stkPrompts, setStkPrompts] = useState(false)
  const [maxPerDay, setMaxPerDay] = useState('3')
  const [guarantorDays, setGuarantorDays] = useState('30')
  const [crbNoticeDays, setCrbNoticeDays] = useState('14')
  const [crbMinAmount, setCrbMinAmount] = useState('0')

  useEffect(() => {
    if (!data) return
    const byStep = new Map(data.cadence.map((c: { step: string; offset_days: number }) => [c.step, c.offset_days]))
    setEnabled(Object.fromEntries(REMINDER_STEPS.map(s => [s.code, byStep.has(s.code)])))
    setOffsets(Object.fromEntries(REMINDER_STEPS.map(s => [s.code, String(byStep.get(s.code) ?? s.defaultOffset)])))
    setQuietStart(data.quiet_hours_start)
    setQuietEnd(data.quiet_hours_end)
    setStkPrompts(data.stk_prompts_enabled)
    setMaxPerDay(String(data.max_reminders_per_member_per_day))
    setGuarantorDays(String(data.guarantor_alert_after_days))
    setCrbNoticeDays(String(data.crb_listing_notice_days))
    setCrbMinAmount(String(data.crb_listing_min_amount))
  }, [data])

  const handleSave = () => {
    const cadence = REMINDER_STEPS.filter(s => enabled[s.code]).map(s => ({
      step: s.code,
      offset_days: Number(offsets[s.code] ?? s.defaultOffset),
    }))
    save(
      {
        cadence,
        quiet_hours_start: quietStart,
        quiet_hours_end: quietEnd,
        stk_prompts_enabled: stkPrompts,
        max_reminders_per_member_per_day: Number(maxPerDay),
        guarantor_alert_after_days: Number(guarantorDays),
        crb_listing_notice_days: Number(crbNoticeDays),
        crb_listing_min_amount: Number(crbMinAmount),
      },
      {
        onSuccess: () => toast.success('Reminder policy saved.'),
        onError: (err: any) => toast.error(err?.message || 'Failed to save reminder policy.'),
      }
    )
  }

  return (
    <div className="bg-white border border-[#e5ede9] rounded-[10px] p-5 mt-5">
      <div className="font-semibold text-sm text-ink mb-1 border-b border-surface-3 pb-3">Loan reminders &amp; collections notices</div>
      <p className="text-xs text-ink-muted mb-4">
        When members get reminded about a loan repayment, and when a quieter escalation (guarantor
        alert, CRB listing notice) kicks in. Dropping a step below stops that reminder from firing at all.
      </p>

      {isLoading ? (
        <div className="text-sm text-ink-muted py-2">Loading reminder policy…</div>
      ) : error ? (
        <div className="text-sm text-red-600 py-2">Failed to load reminder policy.</div>
      ) : (
        <>
          <div className="space-y-2 mb-4">
            {REMINDER_STEPS.map(s => (
              <div key={s.code} className="flex items-center justify-between px-3 py-2 bg-surface-2 rounded-lg">
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={!!enabled[s.code]}
                    onChange={e => setEnabled(prev => ({ ...prev, [s.code]: e.target.checked }))}
                  />
                  {s.label}
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-ink-faint">offset (days, negative = before due)</span>
                  <input
                    type="number"
                    disabled={!enabled[s.code]}
                    className="w-16 p-1.5 border border-[#e5ede9] rounded-lg text-sm disabled:opacity-50 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                    value={offsets[s.code] ?? ''}
                    onChange={e => setOffsets(prev => ({ ...prev, [s.code]: e.target.value }))}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4 p-4 bg-surface-2 rounded-xl mb-4">
            <div>
              <label className="text-xs text-ink-muted mb-1 block">Quiet hours start</label>
              <input type="time" className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none" value={quietStart} onChange={e => setQuietStart(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-ink-muted mb-1 block">Quiet hours end</label>
              <input type="time" className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none" value={quietEnd} onChange={e => setQuietEnd(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-ink-muted mb-1 block">Max reminders per member per day</label>
              <input type="number" min={1} className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none" value={maxPerDay} onChange={e => setMaxPerDay(e.target.value)} />
            </div>
            <label className="flex items-center gap-1.5 text-xs text-ink-muted self-end pb-2.5">
              <input type="checkbox" checked={stkPrompts} onChange={e => setStkPrompts(e.target.checked)} />
              Include an STK push prompt with reminders
            </label>
          </div>

          <div className="grid grid-cols-3 gap-4 p-4 bg-surface-2 rounded-xl mb-4">
            <div>
              <label className="text-xs text-ink-muted mb-1 block">Guarantor alert after (days overdue)</label>
              <input type="number" min={0} className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none" value={guarantorDays} onChange={e => setGuarantorDays(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-ink-muted mb-1 block">CRB listing notice (days before)</label>
              <input type="number" min={0} className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none" value={crbNoticeDays} onChange={e => setCrbNoticeDays(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-ink-muted mb-1 block">CRB listing minimum amount ({currencyCode()})</label>
              <input type="number" min={0} className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none" value={crbMinAmount} onChange={e => setCrbMinAmount(e.target.value)} />
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-5 py-2 rounded-lg border-none bg-violet-600 text-white text-sm font-semibold cursor-pointer hover:bg-violet-700 transition-colors disabled:opacity-60"
          >
            {isSaving ? 'Saving…' : 'Save reminder policy'}
          </button>
        </>
      )}
    </div>
  )
}

export function Settings() {
  const canSave = usePermission('SACCO_SETTINGS_MANAGE')
  const canSeeAddOns = usePermission('INTELLIGENCE_VIEW')
  const { data, isLoading, error, isPending, save } = useSaccoSettings()
  const [showStepUp, setShowStepUp] = useState(false)
  const [stepUpError, setStepUpError] = useState<string | null>(null)

  // Mirrors the fields SaccoSettingsSerializer actually exposes.
  const [formData, setFormData] = useState({
    min_loan_amount: '',
    max_loan_amount: '',
    loan_multiplier: '',
    guarantor_type_allowed: 'BOTH',
    registration_fee: '',
    monthly_contribution_amount: '',
    minimum_age: '', minimum_share_capital: '', contribution_day: '',
    sms_daily_limit: '',
  })

  const settings = data?.settings
  useEffect(() => {
    if (!settings) return
    setFormData({
      min_loan_amount: String(settings.min_loan_amount ?? 1000),
      max_loan_amount: String(settings.max_loan_amount ?? 500000),
      loan_multiplier: String(settings.loan_multiplier ?? 3),
      guarantor_type_allowed: settings.guarantor_type_allowed ?? 'BOTH',
      registration_fee: String(settings.registration_fee ?? 0),
      minimum_age: String(settings.minimum_age ?? ''),
      minimum_share_capital: String(settings.minimum_share_capital ?? ''),
      contribution_day: String(settings.contribution_day ?? ''),
      monthly_contribution_amount: String(settings.monthly_contribution_amount ?? 0),
      sms_daily_limit: String(settings.sms_daily_limit ?? 1000),
    })
  }, [settings])

  const handleSave = (verificationCode?: string) => {
    if (!canSave || !settings) return
    const parsed = settingsForm.safeParse(formData)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      toast.error(SETTINGS_FIELDS[issue.path[0] as keyof typeof SETTINGS_FIELDS] + ' · ' + issue.message)
      return
    }
    const values = parsed.data

    // Some of these fields (registration_fee, loan_multiplier,
    // min/max_loan_amount) are PRODUCT_RATE_CHANGE-gated on the backend and
    // can 428 for a step-up — the rest apply immediately either way.
    save(
      { ...values, ...(verificationCode ? { verification_code: verificationCode } : {}) },
      {
        onSuccess: (pendingApproval) => {
          setShowStepUp(false)
          setStepUpError(null)
          toast.success(pendingApproval ? 'Rate or fee changes are awaiting approval.' : 'SACCO settings saved.')
        },
        onError: (error: any) => {
          if (error?.status === 428) {
            setShowStepUp(true)
            setStepUpError(error?.message || null)
            return
          }
          toast.error(error?.response?.data?.detail || error?.message || 'Failed to save SACCO settings.')
        },
      }
    )
  }

  const field = (
    label: string,
    key: keyof typeof formData,
    type: 'number' | 'text' = 'number',
    hint?: string
  ) => (
    <div>
      <label className="text-xs text-ink-muted mb-1.5 block">{label}</label>
      <input
        type={type}
        className="w-full p-2.5 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
        value={formData[key] as string}
        onChange={e => setFormData(prev => ({ ...prev, [key]: e.target.value }))}
      />
      {hint && <p className="text-[10px] text-ink-faint mt-1">{hint}</p>}
    </div>
  )

  return (
    <div className="p-5">
      <div className="text-lg font-semibold text-ink mb-1 flex items-center gap-1.5">
        SACCO settings
        <InfoTip text="This SACCO's own configuration — policies, limits, reminders and how the platform behaves for your members." label="About SACCO settings" />
      </div>
      <div className="text-xs text-ink-muted mb-6">SACCO configuration &amp; policy</div>

      <div className="grid grid-cols-2 gap-5">
        {/* SACCO Profile */}
        <div className="bg-white border border-[#e5ede9] rounded-[10px] p-5">
          <div className="font-semibold text-sm text-ink mb-4">SACCO profile</div>

          {isLoading ? (
            <div className="text-sm text-ink-muted py-4">Loading...</div>
          ) : error ? (
            <div className="text-sm text-red-600 py-4">Failed to load SACCO settings.</div>
          ) : data?.sacco ? (
            <div className="space-y-3">
              <div>
                <div className="text-xs text-ink-muted mb-1">SACCO Name</div>
                <div className="text-sm text-ink">{data.sacco.name}</div>
              </div>
              <div>
                <div className="text-xs text-ink-muted mb-1">SASRA licence no.</div>
                <div className="text-sm text-ink">{data.sacco.sasra_reg_no || '—'}</div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-ink-muted mb-1">Sector</div>
                  <div className="text-sm text-ink">{data.sacco.sector || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-ink-muted mb-1">County</div>
                  <div className="text-sm text-ink">{data.sacco.county || '—'}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-sm text-ink-muted py-4">No data available.</div>
          )}
        </div>

        {/* Membership Policy */}
        <div className="bg-white border border-[#e5ede9] rounded-[10px] p-5">
          <div className="font-semibold text-sm text-ink mb-4">Membership policy</div>
          <div className="space-y-4">
            {field(`Registration fee (${currencyCode()})`, 'registration_fee')}
            {field(`Default monthly contribution (${currencyCode()})`, 'monthly_contribution_amount')}
            {field('Minimum joining age', 'minimum_age','number','1–100 years, or leave blank')}
            {field(`Minimum share capital (${currencyCode()})`, 'minimum_share_capital','number','Leave blank if unset')}
            {field('Monthly contribution day', 'contribution_day','number','1–31, or leave blank')}
          </div>
        </div>
      </div>

      {/* Loan Policy */}
      <div className="bg-white border border-[#e5ede9] rounded-[10px] p-5 mt-5">
        <div className="font-semibold text-sm text-ink mb-4 border-b border-surface-3 pb-3">Loan configuration</div>

        <div className="grid grid-cols-3 gap-6 mb-6">
          {field('Max loan multiplier (× savings)', 'loan_multiplier')}
          <div>
            <label className="text-xs text-ink-muted mb-1.5 block">Min loan amount ({currencyCode()})</label>
            <input readOnly aria-readonly="true" className="w-full p-2.5 border border-[#e5ede9] rounded-lg text-sm bg-surface-2 text-ink-muted" value={formData.min_loan_amount} />
            <p className="text-[10px] text-ink-faint mt-1">Now set in the <Link className="underline" to="/settings/rules">Rule book</Link>, under loan limits.</p>
          </div>
          {field(`Max loan amount (${currencyCode()})`, 'max_loan_amount')}
        </div>

        <div className="grid grid-cols-2 gap-6 p-4 bg-surface-2 rounded-xl">
          <div>
            <label className="text-xs text-ink-muted mb-1.5 block">Guarantor types allowed</label>
            <select
              className="w-full p-2 border border-[#e5ede9] rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none bg-white"
              value={formData.guarantor_type_allowed}
              onChange={e => setFormData(prev => ({ ...prev, guarantor_type_allowed: e.target.value }))}
            >
              <option value="MEMBER_ONLY">Internal members only</option>
              <option value="EXTERNAL_ONLY">External only</option>
              <option value="BOTH">Both Internal &amp; External</option>
            </select>
            <p className="text-[10px] text-ink-faint mt-1">
              Whether a specific loan product requires guarantors is set per loan type.
            </p>
          </div>
        </div>
      </div>

      {/* Operational Limits */}
      <div className="bg-white border border-[#e5ede9] rounded-[10px] p-5 mt-5">
        <div className="font-semibold text-sm text-ink mb-1 border-b border-surface-3 pb-3">Operational limits</div>
        <p className="text-xs text-ink-muted mb-4">Controls cost guardrails for the SACCO.</p>

        <div className="grid grid-cols-2 gap-6">
          {field(
            'SMS daily send limit',
            'sms_daily_limit',
            'number',
            'Maximum number of SMS messages that can be sent in a single day. Prevents runaway costs.',
          )}
        </div>
      </div>

      {availableApis.intelligence && canSeeAddOns && <AddOnsCard />}

      <SupportContactCard />

      <HolidayModeCard />

      <ReminderPolicyCard />

      <PaymentSetupCard />

      <StaffMfaSetupCard />

      <SavingsTypesCard />

      <LoanTypesCard />

      <ThemeSettingsCard />

      <MemberFieldsCard />

      <div className="mt-6 flex justify-between items-center">
        <p className="text-xs text-ink-faint">Last updated: {data?.settings?.updated_at ? new Date(data.settings.updated_at as any).toLocaleString() : 'Never'}</p>
        <button
          onClick={() => handleSave()}
          disabled={isPending || !canSave}
          className="px-8 py-2.5 rounded-lg border-none bg-mint-600 text-white text-sm font-bold cursor-pointer hover:bg-mint-700 transition-all shadow-md active:scale-95 disabled:opacity-60"
        >
          {isPending ? 'Updating settings...' : 'Save Configuration'}
        </button>
      </div>

      <StepUpModal
        isOpen={showStepUp}
        description="Changing registration fee, loan multiplier, or min/max loan amount requires second-factor staff authorization."
        error={stepUpError}
        onClose={() => { setShowStepUp(false); setStepUpError(null) }}
        onSubmitCode={(code) => handleSave(code)}
      />
    </div>
  )
}
