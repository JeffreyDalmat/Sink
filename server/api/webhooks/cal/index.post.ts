import { defineHandler } from 'nitro'

import { recordCalEvent } from '../../../services/conversions'
import { readCalWebhook } from '../../../utils/cal-webhook'

export default defineHandler(async (event) => {
  await recordCalEvent(event, await readCalWebhook(event))
  return { ok: true }
})
