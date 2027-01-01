import { defineHandler } from 'nitro'
import { createError, getRouterParam } from 'nitro/h3'

import { recordCalEvent } from '../../../services/conversions'
import { getSharedFolder } from '../../../services/shared-reports'
import { readCalWebhook } from '../../../utils/cal-webhook'

export default defineHandler(async (event) => {
  const token = getRouterParam(event, 'token') ?? ''
  const webhook = await readCalWebhook(event, token)
  const folder = await getSharedFolder(event, token)
  if (!folder) throw createError({ status: 404, statusText: 'Report not found' })
  await recordCalEvent(event, webhook, folder)
  return { ok: true }
})
