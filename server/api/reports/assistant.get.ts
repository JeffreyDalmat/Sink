import { defineHandler, defineRouteMeta } from 'nitro'
import { createError } from 'nitro/h3'

import { getAssistantToken } from '../../utils/derived-token'

defineRouteMeta({
  openAPI: {
    description: 'Get the limited token that lets an AI assistant create links and read results',
    security: [{ bearerAuth: [] }],
  },
})

export default defineHandler((event) => {
  const token = getAssistantToken(event)
  if (!token) throw createError({ status: 503, statusText: 'Site token not configured' })
  return { token }
})
