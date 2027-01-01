import { defineHandler, defineRouteMeta } from 'nitro'
import { createError, getRequestURL } from 'nitro/h3'

import { getCalWebhookSecret } from '../../services/conversions'

defineRouteMeta({
  openAPI: {
    description: 'Get the webhook URL and secret to enter in Cal.com',
    security: [{ bearerAuth: [] }],
  },
})

export default defineHandler((event) => {
  const secret = getCalWebhookSecret(event)
  if (!secret) throw createError({ status: 503, statusText: 'Site token not configured' })
  return { url: `${getRequestURL(event).origin}/api/webhooks/cal`, secret }
})
