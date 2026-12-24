
import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { useSacco } from './useSacco'


type SettingsUiModel = {
  sacco: {
    id: string
    name: string
    sector?: string
    county?: string
    sasra_reg_no?: string
    member_count?: number
  } | null
  settings: {
    min_loan_amount?: number
    max_loan_amount?: number
    loan_multiplier?: number
    guarantor_type_allowed?: string
    registration_fee?: number
    monthly_contribution_amount?: number
    minimum_age?: number | null
    minimum_share_capital?: string | null
    contribution_day?: number | null
    sms_daily_limit?: number
    holiday_mode_enabled?: boolean
    updated_at?: string
  }
}



export function useSaccoSettings() {
  const queryClient = useQueryClient()
  const { data: sacco } = useSacco()

  const q = useQuery({
    queryKey: ['sacco-admin-settings'],
    queryFn: async (): Promise<SettingsUiModel> => {
      const settings = await api.saccoAdmin.getSettings()
      return {
        sacco: sacco ? {
          id: sacco.id,
          name: sacco.name,
          sector: sacco.sector,
          county: sacco.county,
          sasra_reg_no: sacco.sasra_reg_no,
          member_count: sacco.member_count,
        } : null,
        settings,
      }
    },
    staleTime: 0,
    enabled: !!sacco,
  })

  const m = useMutation({
    mutationFn: async (settings: any) => {
      const response = await api.saccoAdmin.updateSettings(settings)
      return Boolean(response?.approval_request_id)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sacco-admin-settings'] })
    },
  })

  // Memoise so the returned `data` reference is stable across renders —
  // otherwise a `useEffect([data])` in the page loops forever.
  const data = useMemo(
    () =>
      q.data
        ? {
            sacco:
              q.data.sacco ?? {
                name: 'SACCO',
                id: '',
                sector: '',
                county: '',
                sasra_reg_no: '',
                member_count: 0,
              },
            settings: q.data.settings,
          }
        : null,
    [q.data]
  )

  return {
    data,
    isLoading: q.isLoading,
    error: q.error,
    isPending: m.isPending,
    save: (
      settings: any,
      options?: {
        onSuccess?: (pendingApproval:boolean) => void
        onError?: (error: unknown) => void
      },
    ) => m.mutate(settings, options),
  }
}


