import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type DemoRequestStatus } from '@saccosphere/api-client'

export function useDemoRequests(status?: DemoRequestStatus) {
  return useQuery({
    queryKey: ['demo-requests', status ?? 'ALL'],
    queryFn: () => api.superAdmin.getDemoRequests(status),
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
}

// Small poll for the sidebar badge: how many requests nobody has handled yet.
export function useNewDemoRequestCount() {
  const { data } = useDemoRequests('NEW')
  return data?.length ?? 0
}

export function useUpdateDemoRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; status?: DemoRequestStatus; notes?: string }) =>
      api.superAdmin.updateDemoRequest(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['demo-requests'] }),
  })
}
