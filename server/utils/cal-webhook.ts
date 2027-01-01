import type { H3Event } from 'nitro/h3'
import { createError, getHeader } from 'nitro/h3'

import { type CalWebhook, CalWebhookSchema, isCalSignatureValid } from '../services/conversions'

export async function readCalWebhook(event: H3Event, shareToken?: string): Promise<CalWebhook> {
  const rawBody = await event.req.text()
  const signature = getHeader(event, 'x-cal-signature-256') ?? ''
  if (!(await isCalSignatureValid(event, rawBody, signature, shareToken)))
    throw createError({ status: 401, statusText: 'Invalid signature' })

  let body: unknown
  try {
    body = JSON.parse(rawBody)
  } catch {
    throw createError({ status: 400, statusText: 'Invalid JSON' })
  }
  const webhook = CalWebhookSchema.safeParse(body)
  if (!webhook.success) throw createError({ status: 400, statusText: 'Invalid payload' })
  return webhook.data
}
