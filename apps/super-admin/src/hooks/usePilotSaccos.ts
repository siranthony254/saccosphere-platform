import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type PilotFilters, type PilotProspectDetail, type PilotProspectInput } from '@saccosphere/api-client'

const KEY = 'pilot-saccos'

export function usePilotSummary() {
  return useQuery({
    queryKey: [KEY, 'summary'],
    queryFn: api.superAdmin.getPilotSummary,
    refetchInterval: 60_000,
  })
}

export function usePilotProspects(filters: PilotFilters) {
  return useQuery({
    queryKey: [KEY, 'list', filters],
    queryFn: () => api.superAdmin.getPilotProspects(filters),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })
}

export function usePilotProspect(id: string) {
  return useQuery({
    queryKey: [KEY, 'detail', id],
    queryFn: () => api.superAdmin.getPilotProspect(id),
  })
}

/** Every change answers with the fresh record, so it goes straight in. */
function usePilotChange<T>(change: (input: T) => Promise<PilotProspectDetail>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: change,
    onSuccess: (prospect) => {
      queryClient.setQueryData([KEY, 'detail', prospect.id], prospect)
      void queryClient.invalidateQueries({ queryKey: [KEY, 'list'] })
      void queryClient.invalidateQueries({ queryKey: [KEY, 'summary'] })
    },
  })
}

export const useAddPilotProspect = () => usePilotChange((data: PilotProspectInput) => api.superAdmin.addPilotProspect(data))
export const useUpdatePilotProspect = (id: string) =>
  usePilotChange((data: PilotProspectInput) => api.superAdmin.updatePilotProspect(id, data))
export const useMarkPilotSent = (id: string) => usePilotChange(() => api.superAdmin.markPilotInvitationSent(id))
export const useReplacePilotLink = (id: string) => usePilotChange(() => api.superAdmin.replacePilotLink(id))
