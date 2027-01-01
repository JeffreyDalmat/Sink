import { defineHandler } from 'nitro'
import { createError, getRouterParam, getValidatedQuery, setHeader } from 'nitro/h3'

import type { PublicReport } from '#shared/schemas/report'
import { ReportQuerySchema } from '#shared/schemas/report'

import { getReport } from '../../services/reports'
import { getSharedFolder } from '../../services/shared-reports'

export default defineHandler(async (event): Promise<PublicReport> => {
  const { from } = await getValidatedQuery(event, ReportQuerySchema.pick({ from: true }))
  const folder = await getSharedFolder(event, getRouterParam(event, 'token') ?? '')
  if (!folder) throw createError({ status: 404, statusText: 'Report not found' })

  setHeader(event, 'Cache-Control', 'private, no-store')
  setHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  const report = await getReport(event, { from, folder })
  // Deal values are the owner's own notes.
  return {
    folder,
    report: {
      ...report,
      links: report.links.map(({ won: _won, revenue: _revenue, ...link }) => link),
    },
  }
})
