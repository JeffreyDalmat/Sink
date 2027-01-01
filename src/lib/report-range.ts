import { daysAgo } from '#shared/utils/report-series'

export const REPORT_RANGES = {
  '30d': 'dashboard.date_picker.last_30d',
  '90d': 'dashboard.date_picker.last_90d',
  '365d': 'dashboard.reports.last_12m',
  all: 'dashboard.reports.all_time',
} as const

export type ReportRange = keyof typeof REPORT_RANGES

export function getRangeStart(range: ReportRange): string | undefined {
  return range === 'all' ? undefined : daysAgo(Number.parseInt(range, 10) - 1)
}
