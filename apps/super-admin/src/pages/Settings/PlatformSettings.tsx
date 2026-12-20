import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import { api } from '@saccosphere/api-client'
import { SupportContactForm, ThemePicker } from '@saccosphere/ui'
import { useAuthStore } from '../../store/useAuthStore'
import { PageHeader } from '../../components/ui/PageHeader'
import { Card } from '../../components/ui/Card'
import { StepUpModal } from '../../components/auth/StepUpModal'

function HolidayModeCard() {
  const queryClient = useQueryClient()
  const [showStepUp, setShowStepUp] = useState(false)
  const [pendingTargetState, setPendingTargetState] = useState<boolean | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const { data: holidayData, isLoading } = useQuery({
    queryKey: ['superadmin-holiday-mode'],
    queryFn: () => api.superAdmin.getHolidayMode(),
  })

  const isHolidayMode = Boolean(holidayData?.holiday_mode_enabled)

  const updateMutation = useMutation({
    mutationFn: (enabled: boolean) => api.superAdmin.updateHolidayMode(enabled),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-holiday-mode'] })
      setStatusMessage(
        res.holiday_mode_enabled
          ? 'Platform Holiday / Heightened Risk Mode is now ACTIVE. B2C limits lowered and approvals enforced.'
          : 'Platform Holiday Mode is now DEACTIVATED. Standard operational limits restored.'
      )
      setTimeout(() => setStatusMessage(null), 5000)
    },
    onError: (err: any) => {
      setStatusMessage(err?.message || 'Failed to update Holiday Mode.')
    },
  })

  const handleToggleClick = (targetState: boolean) => {
    setPendingTargetState(targetState)
    setShowStepUp(true)
  }

  const handleStepUpSuccess = () => {
    if (pendingTargetState !== null) {
      updateMutation.mutate(pendingTargetState)
      setPendingTargetState(null)
    }
  }

  return (
    <Card title="Platform Holiday & Risk Control Mode" className="mt-5">
      <div className="space-y-3">
        <p className="text-xs text-ink-muted leading-relaxed">
          Platform-wide risk governance switch. Enabling Holiday Mode applies heightened risk controls across all active SACCOs:
          lowers M-Pesa B2C instant disbursement thresholds, forces step-up/maker-checker on automated disbursements, and flags abnormal transaction velocity.
        </p>

        {statusMessage && (
          <div className="p-3 bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs rounded-lg font-semibold">
            {statusMessage}
          </div>
        )}

        <div className="flex items-center justify-between p-4 bg-surface-2 rounded-xl border border-ink-faint">
          <div>
            <div className="text-sm font-bold text-ink">
              Platform Holiday / Heightened Risk Mode
            </div>
            <div className="text-xs text-ink-muted">
              Current Status:{' '}
              <span className={isHolidayMode ? 'font-bold text-amber-700' : 'font-bold text-mint-700'}>
                {isLoading ? 'Checking...' : isHolidayMode ? 'ENABLED (Heightened Risk Controls)' : 'DISABLED (Standard Operation)'}
              </span>
            </div>
          </div>

          <button
            onClick={() => handleToggleClick(!isHolidayMode)}
            disabled={isLoading || updateMutation.isPending}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer text-white ${
              isHolidayMode
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            {updateMutation.isPending
              ? 'Updating...'
              : isHolidayMode
              ? 'Disable Holiday Mode'
              : 'Enable Holiday Mode'}
          </button>
        </div>
      </div>

      <StepUpModal
        isOpen={showStepUp}
        title="Authorize Holiday Mode Change"
        description={`Changing Platform Holiday Mode to ${pendingTargetState ? 'ENABLED' : 'DISABLED'} requires confirmation.`}
        onClose={() => setShowStepUp(false)}
        onSubmitCode={() => { setShowStepUp(false); handleStepUpSuccess() }}
      />
    </Card>
  )
}

function SupportContactCard() {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ['platform-support-contact'], queryFn: () => api.support.getPlatformContact() })

  return (
    <Card title="Member support contacts" className="mt-5">
      <p className="text-xs text-ink-muted mb-4">
        How members reach SaccoSphere for help with the app. Shown on the Support page in the member app.
      </p>
      <SupportContactForm
        contact={query.data}
        isLoading={query.isLoading}
        loadError={query.isError}
        onRetry={() => query.refetch()}
        onSave={async (values) => {
          queryClient.setQueryData(['platform-support-contact'], await api.support.updatePlatformContact(values))
        }}
      />
    </Card>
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
    <Card title="Super Admin 2FA / MFA Security" className="mt-5">
      <p className="text-xs text-ink-muted mb-4">
        Multi-Factor Authentication (TOTP / Authenticator App) for super-admin step-up verification on platform-wide control actions (holiday mode, billing exemptions, role grants).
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
              onClick={() => { setRecoveryCodes(null); setStatus({ type: 'success', message: 'MFA is now enabled for your super admin account.' }) }}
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
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer"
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
          <div className="text-xs font-bold text-ink">Scan this with your Authenticator app, or add the key below manually:</div>

          <div className="flex justify-center bg-white p-3 rounded border">
            <QRCodeSVG value={mfaData.otpauth_uri} size={160} />
          </div>

          <div className="p-2 bg-white rounded font-mono text-xs text-indigo-700 font-bold border tracking-wider break-all">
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
    </Card>
  )
}

export function PlatformSettings() {
  const { user } = useAuthStore()

  return (
    <div className="p-5">
      <PageHeader
        title="Platform configuration"
        subtitle="SaccoSphere global configuration — super admin only"
        info="Settings that apply to the whole platform, not just one SACCO — things like maintenance/holiday mode and your own account security."
      />

      <div className="grid grid-cols-2 gap-5">
        <Card title="Signed-in account">
          {user ? (
            <div className="space-y-3 text-sm">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-ink-muted">Name</div>
                <div className="font-medium">
                  {user.first_name} {user.last_name}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-ink-muted">Email</div>
                <div className="font-medium">{user.email}</div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-ink-muted">Phone</div>
                <div className="font-medium">{user.phone_number || '—'}</div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-ink-muted">Role</div>
                <div className="font-medium capitalize">{user.role}</div>
              </div>
            </div>
          ) : (
            <div className="text-sm text-ink-muted">Loading user profile...</div>
          )}
        </Card>

        <Card title="Platform Controls">
          <div className="text-sm text-ink-muted leading-relaxed">
            Platform-wide risk policies, holiday mode controls, and MFA step-up security are configured below. SaccoSphere infrastructure settings are managed securely through environment variables and backend governance policies.
          </div>
        </Card>
      </div>

      <SupportContactCard />

      <HolidayModeCard />

      <StaffMfaSetupCard />

      <Card title="Background theme" className="mt-5">
        <p className="text-xs text-ink-muted mb-4">
          Applies instantly across the whole console — every screen shares this one setting.
        </p>
        <ThemePicker />
      </Card>
    </div>
  )
}
