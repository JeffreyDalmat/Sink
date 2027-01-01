import { createHmac } from 'node:crypto'

import { and, desc, eq, inArray } from 'drizzle-orm'
import type { H3Event } from 'nitro/h3'
import { z } from 'zod'

import type { Booking, BookingOutcome } from '#shared/schemas/report'
import { getLinkName } from '#shared/utils/link-name'

import { conversions, links } from '../database/schema'
import { getRequestDrizzle } from '../utils/bindings'
import { CAL_METADATA_KEY } from '../utils/conversion-target'
import { deriveToken } from '../utils/derived-token'
import { timingSafeStringEqual } from '../utils/link-password'

export const CalWebhookSchema = z.object({
  triggerEvent: z.string(),
  payload: z
    .object({
      uid: z.string().min(1).max(255).optional(),
      rescheduleUid: z.string().max(255).nullish(),
      startTime: z.string().max(64).nullish(),
      type: z.string().max(255).nullish(),
      metadata: z.record(z.string(), z.unknown()).nullish(),
    })
    .optional(),
})

export type CalWebhook = z.infer<typeof CalWebhookSchema>

/** A shared report has its own secret, so that a client never holds the owner's. */
export function getCalWebhookSecret(event: H3Event, shareToken?: string): string | undefined {
  return deriveToken(event, shareToken ? `cal-webhook:${shareToken}` : 'cal-webhook')
}

export async function isCalSignatureValid(
  event: H3Event,
  rawBody: string,
  signature: string,
  shareToken?: string,
): Promise<boolean> {
  const secret = getCalWebhookSecret(event, shareToken)
  if (!secret) return false
  return timingSafeStringEqual(
    signature,
    createHmac('sha256', secret).update(rawBody).digest('hex'),
  )
}

/** Visitors can edit URL parameters, so only slugs of existing links are kept. */
async function resolveSlug(
  event: H3Event,
  value: unknown,
  folder?: string,
): Promise<string | null> {
  if (typeof value !== 'string' || !value) return null
  const [link] = await getRequestDrizzle(event)
    .select({ slug: links.slug })
    .from(links)
    .where(and(eq(links.slug, value), folder ? eq(links.folder, folder) : undefined))
    .limit(1)
  return link?.slug ?? null
}

function parseStart(value: string | null | undefined): number | undefined {
  const time = Date.parse(value ?? '')
  return Number.isNaN(time) ? undefined : Math.floor(time / 1000)
}

/** With `folder`, the event comes from a client's Cal.com account and can only touch that folder. */
export async function recordCalEvent(
  event: H3Event,
  { triggerEvent, payload }: CalWebhook,
  folder?: string,
): Promise<void> {
  const uid = payload?.uid
  if (!uid) return
  const db = getRequestDrizzle(event)
  const startsAt = parseStart(payload.startTime)
  const matches = (value: string) =>
    and(
      eq(conversions.uid, value),
      folder
        ? inArray(
            conversions.slug,
            db.select({ slug: links.slug }).from(links).where(eq(links.folder, folder)),
          )
        : undefined,
    )

  if (triggerEvent === 'BOOKING_CANCELLED' || triggerEvent === 'BOOKING_REJECTED') {
    await db.update(conversions).set({ status: 'cancelled' }).where(matches(uid))
    return
  }

  // Cal.com gives a rescheduled booking a new uid. Keep the original row and its attribution.
  if (triggerEvent === 'BOOKING_RESCHEDULED' && payload.rescheduleUid) {
    const moved = await db
      .update(conversions)
      .set({ uid, startsAt })
      .where(matches(payload.rescheduleUid))
      .returning({ uid: conversions.uid })
    if (moved.length) return
  } else if (triggerEvent !== 'BOOKING_CREATED') {
    return
  }

  const slug = await resolveSlug(event, payload.metadata?.[CAL_METADATA_KEY], folder)
  // A client's bookings that did not come from their links are none of our business.
  if (folder && !slug) return

  await db
    .insert(conversions)
    .values({
      uid,
      slug,
      startsAt,
      eventType: payload.type ?? '',
      createdAt: Math.floor(Date.now() / 1000),
    })
    .onConflictDoNothing()
}

export async function listBookings(event: H3Event): Promise<Booking[]> {
  const rows = await getRequestDrizzle(event)
    .select({
      uid: conversions.uid,
      slug: conversions.slug,
      comment: links.comment,
      eventType: conversions.eventType,
      startsAt: conversions.startsAt,
      createdAt: conversions.createdAt,
      outcome: conversions.outcome,
      amount: conversions.amount,
    })
    .from(conversions)
    .leftJoin(links, eq(links.slug, conversions.slug))
    .where(eq(conversions.status, 'booked'))
    .orderBy(desc(conversions.createdAt))
    .limit(200)
  return rows.map(({ comment, ...row }) => ({ ...row, name: getLinkName(comment) }))
}

export async function setBookingOutcome(
  event: H3Event,
  { uid, outcome, amount }: BookingOutcome,
): Promise<boolean> {
  const rows = await getRequestDrizzle(event)
    .update(conversions)
    .set({ outcome, amount: outcome === 'won' ? amount : null })
    .where(eq(conversions.uid, uid))
    .returning({ uid: conversions.uid })
  return rows.length > 0
}
