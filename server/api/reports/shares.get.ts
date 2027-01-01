import { defineHandler, defineRouteMeta } from 'nitro'

import { listSharedReports } from '../../services/shared-reports'

defineRouteMeta({
  openAPI: { description: 'List shared reports', security: [{ bearerAuth: [] }] },
})

export default defineHandler((event) => listSharedReports(event))
