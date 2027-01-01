import { createHmac } from 'node:crypto'

import type { H3Event } from 'nitro/h3'

import { getRuntimeConfig } from '../config/runtime'
import { timingSafeStringEqual } from './link-password'

/** Derived from the site token, so there is no extra secret to configure on the Worker. */
export function deriveToken(event: H3Event, purpose: string): string | undefined {
  const { siteToken } = getRuntimeConfig(event)
  return siteToken
    ? createHmac('sha256', siteToken).update(`sink:${purpose}`).digest('hex')
    : undefined
}

/** Lets an AI assistant create links and read results, but never edit or delete anything. */
export function getAssistantToken(event: H3Event): string | undefined {
  return deriveToken(event, 'assistant')
}

const ASSISTANT_ROUTES = new Set([
  'POST /api/link/create',
  'GET /api/link/folders',
  'GET /api/link/list',
  'GET /api/link/query',
  'GET /api/link/search',
  'GET /api/link/tags',
  'GET /api/reports',
  'GET /api/utm-templates',
])

export async function isAssistantRequest(event: H3Event, token: string): Promise<boolean> {
  if (!ASSISTANT_ROUTES.has(`${event.req.method} ${event.url.pathname}`)) return false
  const expected = getAssistantToken(event)
  return expected !== undefined && timingSafeStringEqual(token, expected)
}
