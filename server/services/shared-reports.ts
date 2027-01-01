import { asc, eq } from 'drizzle-orm'
import type { H3Event } from 'nitro/h3'
import { getRequestURL } from 'nitro/h3'

import type { SharedReport } from '#shared/schemas/report'

import { sharedReports } from '../database/schema'
import { getRequestDrizzle } from '../utils/bindings'
import { getCalWebhookSecret } from './conversions'

export async function listSharedReports(event: H3Event): Promise<SharedReport[]> {
  const rows = await getRequestDrizzle(event)
    .select()
    .from(sharedReports)
    .orderBy(asc(sharedReports.folder))
  return rows.map(({ token, folder }) => ({
    token,
    folder,
    path: `/share/${token}`,
    url: `${getRequestURL(event).origin}/api/webhooks/cal/${token}`,
    secret: getCalWebhookSecret(event, token) ?? '',
  }))
}

/** A folder keeps its existing page when it is shared again. */
export async function shareFolder(event: H3Event, folder: string): Promise<void> {
  await getRequestDrizzle(event)
    .insert(sharedReports)
    .values({
      token: crypto.randomUUID().replaceAll('-', ''),
      folder,
      createdAt: Math.floor(Date.now() / 1000),
    })
    .onConflictDoNothing()
}

export async function unshareReport(event: H3Event, token: string): Promise<void> {
  await getRequestDrizzle(event).delete(sharedReports).where(eq(sharedReports.token, token))
}

export async function getSharedFolder(event: H3Event, token: string): Promise<string | undefined> {
  const [row] = await getRequestDrizzle(event)
    .select({ folder: sharedReports.folder })
    .from(sharedReports)
    .where(eq(sharedReports.token, token))
    .limit(1)
  return row?.folder
}
