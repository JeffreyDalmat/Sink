import { defineHandler, defineRouteMeta } from 'nitro'

import { SharedReportFolderSchema } from '#shared/schemas/report'

import { listSharedReports, shareFolder } from '../../services/shared-reports'
import { parseValidatedBody } from '../../utils/validation'

defineRouteMeta({
  openAPI: {
    description: 'Create a public report page for a folder',
    security: [{ bearerAuth: [] }],
  },
})

export default defineHandler(async (event) => {
  const { folder } = await parseValidatedBody(event, SharedReportFolderSchema)
  await shareFolder(event, folder)
  return listSharedReports(event)
})
