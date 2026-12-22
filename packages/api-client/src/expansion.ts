import { z } from 'zod'
import { organisationPreview, organisationType, queuedApproval, type OrganisationType } from '@saccosphere/schemas'
import { apiCall } from './core'

const id = (value: string) => z.string().uuid().parse(value)
const required = (value: string) => z.string().trim().min(1).parse(value)
export const organisations = {
  preview: async (sacco: string, type: OrganisationType) =>
    organisationPreview.parse(await apiCall('POST', '/sectors/saccos/' + id(sacco) + '/organisation-type/preview/', { to_type: organisationType.parse(type) })),
  request: async (sacco: string, type: OrganisationType, reason: string) =>
    queuedApproval.parse(await apiCall('POST', '/sectors/saccos/' + id(sacco) + '/organisation-type/', { to_type: organisationType.parse(type), reason: required(reason) })),
}
