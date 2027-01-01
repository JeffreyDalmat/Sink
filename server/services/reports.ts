import { and, desc, eq, gte, sql } from 'drizzle-orm'
import type { H3Event } from 'nitro/h3'

import type { Report } from '#shared/schemas/report'

import { conversions, dailyClicks } from '../database/schema'
import { getRequestDrizzle } from '../utils/bindings'

const TOP_LIMIT = 10

export async function getReport(event: H3Event, from?: string): Promise<Report> {
  const db = getRequestDrizzle(event)
  const inRange = from ? gte(dailyClicks.day, from) : undefined
  const clicks = sql<number>`sum(${dailyClicks.clicks})`
  const bookingDay = sql<string>`date(${conversions.createdAt}, 'unixepoch')`
  const booked = and(
    eq(conversions.status, 'booked'),
    from ? gte(conversions.createdAt, Date.parse(from) / 1000) : undefined,
  )

  const top = (column: typeof dailyClicks.referer | typeof dailyClicks.country) =>
    db
      .select({ name: sql<string>`${column}`, clicks })
      .from(dailyClicks)
      .where(inRange)
      .groupBy(column)
      .orderBy(desc(clicks))
      .limit(TOP_LIMIT)

  const [first, clickDays, clickLinks, referers, countries, bookingDays, bookingLinks] =
    await db.batch([
      db
        .select({
          day: sql<string | null>`(select min(day) from (
          select min(day) as day from daily_clicks
          union all
          select date(min(created_at), 'unixepoch') from conversions where status = 'booked'
        ))`,
        })
        .from(sql`(select 1)`),
      db
        .select({ day: dailyClicks.day, clicks })
        .from(dailyClicks)
        .where(inRange)
        .groupBy(dailyClicks.day),
      db
        .select({ slug: dailyClicks.slug, clicks })
        .from(dailyClicks)
        .where(inRange)
        .groupBy(dailyClicks.slug),
      top(dailyClicks.referer),
      top(dailyClicks.country),
      db
        .select({ day: bookingDay, bookings: sql<number>`count(*)` })
        .from(conversions)
        .where(booked)
        .groupBy(bookingDay),
      db
        .select({ slug: conversions.slug, bookings: sql<number>`count(*)` })
        .from(conversions)
        .where(booked)
        .groupBy(conversions.slug),
    ])

  const days = new Map(clickDays.map((row) => [row.day, { ...row, bookings: 0 }]))
  for (const { day, bookings } of bookingDays)
    days.set(day, { day, clicks: days.get(day)?.clicks ?? 0, bookings })

  const links = new Map<string | null, Report['links'][number]>(
    clickLinks.map((row) => [row.slug, { ...row, bookings: 0 }]),
  )
  for (const { slug, bookings } of bookingLinks)
    links.set(slug, { slug, clicks: links.get(slug)?.clicks ?? 0, bookings })

  return {
    since: first[0]?.day ?? null,
    days: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
    links: [...links.values()].sort((a, b) => b.bookings - a.bookings || b.clicks - a.clicks),
    referers,
    countries,
  }
}
