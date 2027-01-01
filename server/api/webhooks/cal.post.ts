import { defineHandler } from 'nitro'
import { createError, getHeader } from 'nitro/h3'

import { CalWebhookSchema, isCalSignatureValid, recordCalEvent } from '../../services/conversions'

export default defineHandler(async (event) => {
  const rawBody = await event.req.text()
  const signature = getHeader(event, 'x-cal-signature-256') ?? ''
  if (!(await isCalSignatureValid(event, rawBody, signature)))
    throw createError({ status: 401, statusText: 'Invalid signature' })

  let body: unknown
  try {
    body = JSON.parse(rawBody)
  } catch {
    throw createError({ status: 400, statusText: 'Invalid JSON' })
  }
  const webhook = CalWebhookSchema.safeParse(body)
  if (!webhook.success) throw createError({ status: 400, statusText: 'Invalid payload' })

  await recordCalEvent(event, webhook.data)
  return { ok: true }
})
