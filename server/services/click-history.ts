import { sql } from 'kysely'

import { getRuntimeConfigFromEnv } from '../config/runtime'
import { requireD1Database } from '../utils/bindings'
import { queryAnalyticsBinding } from './analytics/client'
import { logsMap } from './analytics/fields'
import { compileAnalyticsQuery, createAnalyticsQuery } from './analytics/sql'
import { trafficTypes } from './analytics/traffic'

const RETENTION_DAYS = 90
const DAY_MS = 86_400_000
const ROW_LIMIT = 10_000

export interface DailyClicksRow extends Record<string, unknown> {
  day: string
  slug: string
  country: string
  referer: string
  clicks: number | string
}

/** A full page can end in the middle of its last day, so that day waits for the next run. */
export function dropPartialDay(rows: DailyClicksRow[], limit = ROW_LIMIT): DailyClicksRow[] {
  const lastDay = rows.at(-1)?.day
  if (rows.length < limit || rows[0]?.day === lastDay) return rows
  return rows.filter((row) => row.day !== lastDay)
}

/**
 * Copies daily click totals from Analytics Engine to D1. The first run takes the whole
 * retention window. Later runs resume two days before the last stored day.
 */
export async function syncClickHistory(env: Cloudflare.Env): Promise<void> {
  // Nitro's local runner has no Analytics SQL binding.
  if (!env.ANALYTICS_SQL) return
  const db = requireD1Database(env)

  const last = await db
    .prepare('SELECT max(day) AS day FROM daily_clicks')
    .first<{ day: string | null }>()
  const start = last?.day ? Date.parse(last.day) - 2 * DAY_MS : Date.now() - RETENTION_DAYS * DAY_MS

  const query = createAnalyticsQuery(getRuntimeConfigFromEnv(env).dataset)
    .select([
      sql<string>`formatDateTime(${sql.ref('timestamp')}, '%Y-%m-%d', 'Etc/UTC')`.as('day'),
      sql.ref<string>(logsMap.slug).as('slug'),
      sql.ref<string>(logsMap.country).as('country'),
      sql.ref<string>(logsMap.referer).as('referer'),
      sql<number>`COUNT(*)`.as('clicks'),
    ])
    .where(sql<boolean>`double3 = ${trafficTypes.indexOf('regular')}`)
    .where(sql<boolean>`timestamp >= ${new Date(start).toISOString()}`)
    .groupBy(['day', 'slug', 'country', 'referer'])
    .orderBy('day')
    .limit(sql.lit(ROW_LIMIT))

  const { data } = await queryAnalyticsBinding<DailyClicksRow>(
    env.ANALYTICS_SQL,
    compileAnalyticsQuery(query),
  )
  const rows = dropPartialDay(data)
  if (!rows.length) return

  // One JSON parameter keeps the write atomic and within D1's parameter limit.
  // Never lower a total: old events may already have left Analytics Engine.
  await db
    .prepare(
      `INSERT INTO daily_clicks (day, slug, country, referer, clicks)
       SELECT value ->> 'day', value ->> 'slug', coalesce(value ->> 'country', ''),
         coalesce(value ->> 'referer', ''), CAST(value ->> 'clicks' AS INTEGER)
       FROM json_each(?) WHERE true
       ON CONFLICT DO UPDATE SET clicks = max(clicks, excluded.clicks)`,
    )
    .bind(JSON.stringify(rows))
    .run()
}
