import { createHmac } from 'node:crypto'

import { eq } from 'drizzle-orm'
import type { H3Event } from 'nitro/h3'
import { z } from 'zod'

import { getRuntimeConfig } from '../config/runtime'
import { conversions, links } from '../database/schema'
import { getRequestDrizzle } from '../utils/bindings'
import { CAL_METADATA_KEY } from '../utils/conversion-target'
import { timingSafeStringEqual } from '../utils/link-password'

export const CalWebhookSchema = z.object({
  triggerEvent: z.string(),
  payload: z
    .object({
      uid: z.string().min(1).max(255).optional(),
      rescheduleUid: z.string().max(255).nullish(),
      type: z.string().max(255).nullish(),
      metadata: z.record(z.string(), z.unknown()).nullish(),
    })
    .optional(),
})

export type CalWebhook = z.infer<typeof CalWebhookSchema>

/** Derived from the site token, so there is no extra secret to configure on the Worker. */
export function getCalWebhookSecret(event: H3Event): string | undefined {
  const { siteToken } = getRuntimeConfig(event)
  return siteToken
    ? createHmac('sha256', siteToken).update('sink:cal-webhook').digest('hex')
    : undefined
}

export async function isCalSignatureValid(
  event: H3Event,
  rawBody: string,
  signature: string,
): Promise<boolean> {
  const secret = getCalWebhookSecret(event)
  if (!secret) return false
  return timingSafeStringEqual(
    signature,
    createHmac('sha256', secret).update(rawBody).digest('hex'),
  )
}

/** Visitors can edit URL parameters, so only slugs of existing links are kept. */
async function resolveSlug(event: H3Event, value: unknown): Promise<string | null> {
  if (typeof value !== 'string' || !value) return null
  const [link] = await getRequestDrizzle(event)
    .select({ slug: links.slug })
    .from(links)
    .where(eq(links.slug, value))
    .limit(1)
  return link?.slug ?? null
}

export async function recordCalEvent(
  event: H3Event,
  { triggerEvent, payload }: CalWebhook,
): Promise<void> {
  const uid = payload?.uid
  if (!uid) return
  const db = getRequestDrizzle(event)

  if (triggerEvent === 'BOOKING_CANCELLED' || triggerEvent === 'BOOKING_REJECTED') {
    await db.update(conversions).set({ status: 'cancelled' }).where(eq(conversions.uid, uid))
    return
  }

  // Cal.com gives a rescheduled booking a new uid. Keep the original row and its attribution.
  if (triggerEvent === 'BOOKING_RESCHEDULED' && payload.rescheduleUid) {
    const moved = await db
      .update(conversions)
      .set({ uid })
      .where(eq(conversions.uid, payload.rescheduleUid))
      .returning({ uid: conversions.uid })
    if (moved.length) return
  } else if (triggerEvent !== 'BOOKING_CREATED') {
    return
  }

  await db
    .insert(conversions)
    .values({
      uid,
      slug: await resolveSlug(event, payload.metadata?.[CAL_METADATA_KEY]),
      eventType: payload.type ?? '',
      createdAt: Math.floor(Date.now() / 1000),
    })
    .onConflictDoNothing()
}
