import { createHmac } from 'node:crypto'

import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'

import { conversions, dailyClicks } from '../../server/database/schema'
import type {
  Booking,
  CalWebhookSetup,
  PublicReport,
  Report,
  SharedReport,
} from '../../shared/schemas/report'
import {
  db,
  deleteStoredLink,
  fetch,
  fetchWithAuth,
  postJson,
  putJson,
  runScheduledTasks,
  setLinkStoreD1Mode,
} from '../utils'

async function getJson<T>(path: string): Promise<T> {
  const response = await fetchWithAuth(path)
  expect(response.status).toBe(200)
  return response.json<T>()
}

async function sendCalEvent(
  triggerEvent: string,
  payload: Record<string, unknown>,
  target?: CalWebhookSetup,
) {
  const { url, secret } = target ?? (await getJson<CalWebhookSetup>('/api/reports/cal'))
  const body = JSON.stringify({ triggerEvent, payload })
  const signature = createHmac('sha256', secret).update(body).digest('hex')
  const response = await fetch(new URL(url).pathname, {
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
    expect(report.links).toContainEqual(expect.objectContaining({ slug, clicks: 5, bookings: 1 }))

    const recent = await getJson<Report>('/api/reports?from=2021-01-01')
    expect(recent.links).toContainEqual(expect.objectContaining({ slug, clicks: 0, bookings: 1 }))
    expect((await fetchWithAuth('/api/reports?from=nope')).status).toBe(400)
  })

  it('records the outcome and value of a booking', async () => {
    const uid = crypto.randomUUID()
    await sendCalEvent('BOOKING_CREATED', {
      uid,
      startTime: '2030-01-02T10:00:00Z',
      metadata: { sink: slug },
    })
    const won = { uid, outcome: 'won', amount: 150_000 }
    expect((await putJson('/api/reports/bookings', won)).status).toBe(200)
    expect((await putJson('/api/reports/bookings', { ...won, uid: 'missing' })).status).toBe(404)
    expect(await getJson<Booking[]>('/api/reports/bookings')).toContainEqual(
      expect.objectContaining({
        ...won,
        slug,
        startsAt: Date.parse('2030-01-02T10:00:00Z') / 1000,
      }),
    )
    const totals = async () =>
      (await getJson<Report>('/api/reports')).links.find((link) => link.slug === slug)
    expect(await totals()).toMatchObject({ won: 1, revenue: 150_000 })

    await putJson('/api/reports/bookings', { ...won, outcome: 'lost' })
    expect(await totals()).toMatchObject({ won: 0, revenue: 0 })
  })

  it('shares one folder without exposing anything else', async () => {
    const folder = `Client ${crypto.randomUUID()}`
    const clientSlug = `client-${crypto.randomUUID()}`
    await postJson('/api/link/create', {
      slug: clientSlug,
      url: 'https://cal.com/client/call',
      comment: 'Bio link\nprivate note',
      folder,
    })
    const shares = (await (
      await postJson('/api/reports/shares', { folder })
    ).json()) as SharedReport[]
    const share = shares.find((item) => item.folder === folder)!

    const [clientUid, otherUid, ownUid] = [1, 2, 3].map(() => crypto.randomUUID())
    await sendCalEvent('BOOKING_CREATED', { uid: clientUid, metadata: { sink: clientSlug } }, share)
    await sendCalEvent('BOOKING_CREATED', { uid: otherUid, metadata: { sink: slug } }, share)
    await sendCalEvent('BOOKING_CREATED', { uid: ownUid, metadata: { sink: slug } })
    await sendCalEvent('BOOKING_CANCELLED', { uid: ownUid }, share)
    expect(await findConversion(otherUid!)).toBeUndefined()
    expect(await findConversion(ownUid!)).toMatchObject({ status: 'booked' })

    await putJson('/api/reports/bookings', { uid: clientUid, outcome: 'won', amount: 100 })
    const page = await fetch(`/api/share/${share.token}`)
    expect(page.status).toBe(200)
    expect(((await page.json()) as PublicReport).report.links).toEqual([
      { slug: clientSlug, name: 'Bio link', clicks: 0, bookings: 1 },
    ])
    const own = await getJson<Report>('/api/reports')
    expect(own.links.some((link) => link.slug === clientSlug)).toBe(false)

    await fetchWithAuth('/api/reports/shares', {
      method: 'DELETE',
      body: JSON.stringify({ token: share.token }),
      headers: { 'Content-Type': 'application/json' },
    })
    expect((await fetch(`/api/share/${share.token}`)).status).toBe(404)
    await db.delete(conversions).where(eq(conversions.slug, clientSlug))
    await deleteStoredLink(clientSlug)
  })

  it('limits the assistant token to creating links and reading results', async () => {
    const { token } = await getJson<{ token: string }>('/api/reports/assistant')
    const call = (method: string, path: string, body?: unknown) =>
      fetch(path, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      })
    const created = `assistant-${crypto.randomUUID()}`
    const link = { slug: created, url: 'https://example.com/assistant' }
    expect((await call('POST', '/api/link/create', link)).status).toBe(201)
    expect((await call('GET', '/api/reports')).status).toBe(200)
    expect((await call('POST', '/api/link/delete', { slug: created })).status).toBe(401)
    expect((await call('PUT', '/api/link/edit', link)).status).toBe(401)
    expect((await call('GET', '/api/reports/cal')).status).toBe(401)
    await deleteStoredLink(created)
  })
})
