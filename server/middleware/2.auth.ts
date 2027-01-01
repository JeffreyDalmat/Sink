import { defineMiddleware } from 'nitro'
import { createError, getHeader, getRequestURL } from 'nitro/h3'

import { getRuntimeConfig } from '../config/runtime'
import {
  isCloudflareAccessRequestAllowed,
  mapCloudflareAccessIdentity,
  verifyCloudflareAccess,
} from '../utils/cloudflare-access'
import { isAssistantRequest } from '../utils/derived-token'
import { timingSafeStringEqual } from '../utils/link-password'
import { isAdmin } from '../utils/ownership'

const ADMIN_ONLY_ROUTES =
  /^\/api\/(?:backup|reports(?:\/[\w-]+)?|link\/migration\/run|link\/owner|link\/owners)\/?$/

export default defineMiddleware(async (event) => {
  const pathname = event.url.pathname
  if (!pathname.startsWith('/api/')) return

  // Public read-only runtime configuration endpoint for the SPA frontend.
  if ((event.req.method === 'GET' || event.req.method === 'HEAD') && pathname === '/api/config')
    return

  // Cal.com signs its requests, and the handler verifies the signature.
  if (event.req.method === 'POST' && /^\/api\/webhooks\/cal(?:\/[\w-]+)?$/.test(pathname)) return

  // Shared reports are public to anyone who holds their unguessable token.
  if (event.req.method === 'GET' && /^\/api\/share\/[\w-]+$/.test(pathname)) return

  const token = getHeader(event, 'Authorization')?.replace(/^Bearer\s+/, '')
  const expectedToken = getRuntimeConfig(event).siteToken
  if (
    token &&
    expectedToken &&
    ((await timingSafeStringEqual(token, expectedToken)) ||
      (await isAssistantRequest(event, token)))
  ) {
    event.context.authMethod = 'site-token'
    event.context.userID = 'root'
    event.context.userEmail = `root@${getRequestURL(event).hostname}`
    return
  }

  const accessIdentity = await verifyCloudflareAccess(event)
  if (accessIdentity) {
    if (isCloudflareAccessRequestAllowed(event)) {
      Object.assign(
        event.context,
        mapCloudflareAccessIdentity(accessIdentity, getRequestURL(event).hostname),
      )
      if (ADMIN_ONLY_ROUTES.test(pathname) && !isAdmin(event)) {
        throw createError({
          status: 403,
          statusText: 'Forbidden',
        })
      }
      return
    }

    throw createError({
      status: 403,
      statusText: 'Forbidden',
    })
  }

  throw createError({
    status: 401,
    statusText: token && token.length < 8 ? 'Token is too short' : 'Unauthorized',
    headers: { 'WWW-Authenticate': 'Bearer' },
  })
})
