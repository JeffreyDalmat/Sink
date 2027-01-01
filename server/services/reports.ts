import { and, desc, eq, gte, inArray, isNull, notInArray, or, sql } from 'drizzle-orm'
import type { H3Event } from 'nitro/h3'

import type { Report, ReportLink } from '#shared/schemas/report'
import { getLinkName } from '#shared/utils/link-name'

import { conversions, dailyClicks, links as linksTable, sharedReports } from '../database/schema'
import { getRequestDrizzle } from '../utils/bindings'

const TOP_LIMIT = 10

interface ReportScope {
  from?: string
  /** Without a folder, the report covers every link outside the folders shared with clients. */
  folder?: string
}

export async function getReport(event: H3Event, { from, folder }: ReportScope): Promise<Report> {
  const db = getRequestDrizzle(event)
  const folderSlugs = db
    .select({ slug: linksTable.slug })
    .from(linksTable)
    .where(
      folder
        ? eq(linksTable.folder, folder)
        : inArray(
            linksTable.folder,
            db.select({ folder: sharedReports.folder }).from(sharedReports),
          ),
    )
  const clickScope = folder
    ? inArray(dailyClicks.slug, folderSlugs)
    : notInArray(dailyClicks.slug, folderSlugs)
  const bookingScope = and(
    eq(conversions.status, 'booked'),
    folder
      ? inArray(conversions.slug, folderSlugs)
      : or(isNull(conversions.slug), notInArray(conversions.slug, folderSlugs)),
  )
  const inRange = and(clickScope, from ? gte(dailyClicks.day, from) : undefined)
  const clicks = sql<number>`sum(${dailyClicks.clicks})`
  const bookingDay = sql<string>`date(${conversions.createdAt}, 'unixepoch')`
  const booked = and(
    bookingScope,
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

  const [
    firstClick,
    firstBooking,
    clickDays,
    clickLinks,
    referers,
    countries,
    bookingDays,
    bookingLinks,
  ] = await db.batch([
    db
      .select({ day: sql<string | null>`min(${dailyClicks.day})` })
      .from(dailyClicks)
      .where(clickScope),
    db
      .select({ day: sql<string | null>`min(${bookingDay})` })
      .from(conversions)
      .where(bookingScope),
    db
      .select({ day: dailyClicks.day, clicks })
      .from(dailyClicks)
      .where(inRange)
      .groupBy(dailyClicks.day),
    db
      .select({ slug: dailyClicks.slug, comment: linksTable.comment, clicks })
      .from(dailyClicks)
      .leftJoin(linksTable, eq(linksTable.slug, dailyClicks.slug))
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
      .select({
        slug: conversions.slug,
        comment: linksTable.comment,
        bookings: sql<number>`count(*)`,
        won: sql<number>`sum(${conversions.outcome} is 'won')`,
        revenue: sql<number>`coalesce(sum(${conversions.amount}), 0)`,
      })
      .from(conversions)
      .leftJoin(linksTable, eq(linksTable.slug, conversions.slug))
      .where(booked)
      .groupBy(conversions.slug),
  ])

  const days = new Map(clickDays.map((row) => [row.day, { ...row, bookings: 0 }]))
  for (const { day, bookings } of bookingDays)
    days.set(day, { day, clicks: days.get(day)?.clicks ?? 0, bookings })

  const links = new Map<string | null, ReportLink>(
    clickLinks.map(({ comment, ...row }) => [
      row.slug,
      { ...row, name: getLinkName(comment), bookings: 0, won: 0, revenue: 0 },
    ]),
  )
  for (const { comment, ...row } of bookingLinks)
    links.set(row.slug, {
      ...row,
      name: getLinkName(comment),
      clicks: links.get(row.slug)?.clicks ?? 0,
    })
  const since = [firstClick[0]?.day, firstBooking[0]?.day].filter((day) => day != null).sort()

  return {
    since: since[0] ?? null,
    days: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
    links: [...links.values()].sort((a, b) => b.bookings - a.bookings || b.clicks - a.clicks),
    referers,
    countries,
  }
}
