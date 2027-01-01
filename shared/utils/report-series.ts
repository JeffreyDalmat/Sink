import type { Report } from '../schemas/report'

const DAY_MS = 86_400_000

export interface ReportPoint {
  date: Date
  clicks: number
  bookings: number
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function daysAgo(days: number, now = Date.now()): string {
  return isoDay(new Date(now - days * DAY_MS))
}

/** Fills empty days, and groups long ranges by week (Monday) or month to keep charts readable. */
export function buildReportSeries(days: Report['days'], from: string, to: string): ReportPoint[] {
  const start = Date.parse(from)
  const end = Date.parse(to)
  const length = (end - start) / DAY_MS
  const bucketOf = (day: number): string => {
    const date = new Date(day)
    if (length > 400) date.setUTCDate(1)
    else if (length > 92) date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
    return isoDay(date)
  }

  const points = new Map<string, ReportPoint>()
  for (let day = start; day <= end; day += DAY_MS) {
    const bucket = bucketOf(day)
    // Local midnight, so that labels show the same calendar day in every timezone.
    if (!points.has(bucket))
      points.set(bucket, { date: new Date(`${bucket}T00:00:00`), clicks: 0, bookings: 0 })
  }
  for (const { day, clicks, bookings } of days) {
    const point = points.get(bucketOf(Date.parse(day)))
    if (!point) continue
    point.clicks += clicks
    point.bookings += bookings
  }
  return [...points.values()]
}
