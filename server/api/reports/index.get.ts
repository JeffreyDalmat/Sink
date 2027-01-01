import { defineHandler, defineRouteMeta } from 'nitro'
import { getValidatedQuery } from 'nitro/h3'

import { ReportQuerySchema } from '#shared/schemas/report'

import { syncClickHistory } from '../../services/click-history'
import { getReport } from '../../services/reports'
import { requireCloudflareEnv } from '../../utils/bindings'

defineRouteMeta({
  openAPI: {
    description: 'Get long-term clicks and bookings',
    security: [{ bearerAuth: [] }],
  },
})

export default defineHandler(async (event) => {
  const { from } = await getValidatedQuery(event, ReportQuerySchema)
  try {
    // Bring today's clicks in. The stored history stays available if this fails.
    await syncClickHistory(requireCloudflareEnv(event))
  } catch {
    console.error('[click-history] Sync failed')
  }
  return getReport(event, from)
})
