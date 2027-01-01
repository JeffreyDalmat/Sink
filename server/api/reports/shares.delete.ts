import { defineHandler, defineRouteMeta } from 'nitro'

import { SharedReportTokenSchema } from '#shared/schemas/report'

import { listSharedReports, unshareReport } from '../../services/shared-reports'
import { parseValidatedBody } from '../../utils/validation'

defineRouteMeta({
  openAPI: {
    description: 'Revoke a public report page',
    security: [{ bearerAuth: [] }],
  },
})

export default defineHandler(async (event) => {
  const { token } = await parseValidatedBody(event, SharedReportTokenSchema)
  await unshareReport(event, token)
  return listSharedReports(event)
})
