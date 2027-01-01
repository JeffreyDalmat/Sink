import { createHmac } from 'node:crypto'

import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'

import { conversions, dailyClicks } from '../../server/database/schema'
import type { CalWebhookSetup, Report } from '../../shared/schemas/report'
import {
  db,
  deleteStoredLink,
  fetch,
  fetchWithAuth,
  postJson,
  runScheduledTasks,
  setLinkStoreD1Mode,
} from '../utils'

async function getJson<T>(path: string): Promise<T> {
  const response = await fetchWithAuth(path)
  expect(response.status).toBe(200)
  return response.json<T>()
}

async function sendCalEvent(triggerEvent: string, payload: Record<string, unknown>) {
  const { secret } = await getJson<CalWebhookSetup>('/api/reports/cal')
  const body = JSON.stringify({ triggerEvent, payload })
  const signature = createHmac('sha256', secret).update(body).digest('hex')
  const response = await fetch('/api/webhooks/cal', {
    method: 'POST',
    body,
    headers: { 'Content-Type': 'application/json', 'X-Cal-Signature-256': signature },
  })
  expect(response.status).toBe(200)
}

async function findConversion(uid: string) {
  const [row] = await db.select().from(conversions).where(eq(conversions.uid, uid))
  return row
}

describe('bookings and long-term reports', { concurrent: false }, () => {
  const slug = `report-${crypto.randomUUID()}`
  const binding = env.ANALYTICS_SQL

  beforeAll(async () => {
    await setLinkStoreD1Mode()
    await postJson('/api/link/create', { slug, url: 'https://cal.com/me/call' })
  })

  afterAll(async () => {
    env.ANALYTICS_SQL = binding
    await Promise.all([
      deleteStoredLink(slug),
      db.delete(conversions).where(eq(conversions.slug, slug)),
      db.delete(dailyClicks).where(eq(dailyClicks.slug, slug)),
    ])
  })

  it('requires authentication for reports and a valid signature for webhooks', async () => {
    expect((await fetch('/api/reports')).status).toBe(401)
    expect((await fetch('/api/reports/cal')).status).toBe(401)
    expect((await postJson('/api/webhooks/cal', { triggerEvent: 'PING' }, false)).status).toBe(401)
  })

  it('adds the slug to a Cal.com destination', async () => {
    const response = await fetch(`/${slug}`, { redirect: 'manual' })
    expect(decodeURIComponent(response.headers.get('location') ?? '')).toBe(
      `https://cal.com/me/call?metadata[sink]=${slug}`,
    )
  })

  it('follows a booking through retries, rescheduling, and cancellation', async () => {
    const [first, second] = [crypto.randomUUID(), crypto.randomUUID()]
    const created = { uid: first, type: 'call', metadata: { sink: slug } }
    await sendCalEvent('BOOKING_CREATED', created)
    await sendCalEvent('BOOKING_CREATED', created)
    expect(await findConversion(first)).toMatchObject({ slug, eventType: 'call', status: 'booked' })

    await sendCalEvent('BOOKING_RESCHEDULED', { uid: second, rescheduleUid: first, type: 'call' })
    expect(await findConversion(first)).toBeUndefined()
    expect(await findConversion(second)).toMatchObject({ slug, status: 'booked' })

    await sendCalEvent('BOOKING_CANCELLED', { uid: second })
    expect(await findConversion(second)).toMatchObject({ status: 'cancelled' })
  })

  it('ignores unknown slugs and unrelated events', async () => {
    const uid = crypto.randomUUID()
    await sendCalEvent('MEETING_ENDED', { uid })
    expect(await findConversion(uid)).toBeUndefined()
    await sendCalEvent('BOOKING_CREATED', { uid, metadata: { sink: `missing-${uid}` } })
    expect(await findConversion(uid)).toMatchObject({ slug: null })
    await db.delete(conversions).where(eq(conversions.uid, uid))
  })

  it('keeps daily clicks after the raw events expire and never lowers a total', async () => {
    const serve = (clicks: number | null) => {
      env.ANALYTICS_SQL = {
        query: async () => ({
          data:
            clicks === null
              ? []
              : [{ day: '2020-01-02', slug, country: 'FR', referer: 'x.com', clicks }],
          rows: 1,
          statistics: { elapsed_ms: 0, rows_read: 0, bytes_read: 0 },
        }),
      } as unknown as typeof binding
    }
    await sendCalEvent('BOOKING_CREATED', { uid: crypto.randomUUID(), metadata: { sink: slug } })
    serve(5)
    await runScheduledTasks()
    serve(3)
    await getJson('/api/reports')
    serve(null)

    const report = await getJson<Report>('/api/reports')
    expect(report.since).toBe('2020-01-02')
    expect(report.days).toContainEqual({ day: '2020-01-02', clicks: 5, bookings: 0 })
    expect(report.links).toContainEqual({ slug, clicks: 5, bookings: 1 })

    const recent = await getJson<Report>('/api/reports?from=2021-01-01')
    expect(recent.links).toContainEqual({ slug, clicks: 0, bookings: 1 })
    expect((await fetchWithAuth('/api/reports?from=nope')).status).toBe(400)
  })
})
