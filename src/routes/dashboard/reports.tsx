import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Report } from '#shared/schemas/report'
import { buildReportSeries, daysAgo } from '#shared/utils/report-series'
import { DashboardHeaderActions } from '@/components/dashboard/DashboardHeaderActions'
import { CalSetupModal } from '@/components/dashboard/reports/CalSetupModal'
import { ReportChart } from '@/components/dashboard/reports/ReportChart'
import { ReportLinksTable, ReportTopTable } from '@/components/dashboard/reports/ReportTables'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { apiFetch, getApiErrorMessage } from '@/lib/api'
import { formatNumber, formatPercent } from '@/lib/number'

export const Route = createFileRoute('/dashboard/reports')({
  ssr: false,
  component: ReportsPage,
})

const RANGES = [
  { value: '30', labelKey: 'dashboard.date_picker.last_30d' },
  { value: '90', labelKey: 'dashboard.date_picker.last_90d' },
  { value: '365', labelKey: 'dashboard.reports.last_12m' },
  { value: 'all', labelKey: 'dashboard.reports.all_time' },
] as const

function ReportsPage() {
  const { t, i18n } = useTranslation()
  const [range, setRange] = useState<(typeof RANGES)[number]['value']>('365')
  const [setupOpen, setSetupOpen] = useState(false)
  const from = range === 'all' ? undefined : daysAgo(Number(range) - 1)
  const query = useQuery({
    queryKey: ['reports', range, from],
    queryFn: () => apiFetch<Report>('/api/reports', { query: { from } }),
  })
  const report = query.data

  const points = useMemo(() => {
    if (!report?.since) return []
    // Start at the first recorded day rather than drawing months without data.
    const start = from && from > report.since ? from : report.since
    return buildReportSeries(report.days, start, daysAgo(0))
  }, [report, from])

  const clicks = points.reduce((sum, point) => sum + point.clicks, 0)
  const bookings = points.reduce((sum, point) => sum + point.bookings, 0)
  const attributed = report?.links.reduce(
    (sum, link) => sum + (link.slug === null ? 0 : link.bookings),
    0,
  )
  const counters = [
    { label: t('dashboard.reports.clicks'), value: formatNumber(clicks, i18n.language) },
    { label: t('dashboard.reports.bookings'), value: formatNumber(bookings, i18n.language) },
    {
      label: t('dashboard.reports.rate'),
      value: clicks ? formatPercent(((attributed ?? 0) / clicks) * 100, i18n.language) : '–',
    },
  ]

  return (
    <div className="space-y-4">
      <h1 className="sr-only">{t('nav.reports')}</h1>
      <DashboardHeaderActions>
        <Select value={range} onValueChange={(value) => value && setRange(value)}>
          <SelectTrigger aria-label={t('dashboard.date_range')}>
            <SelectValue>
              {t(RANGES.find((item) => item.value === range)?.labelKey ?? RANGES[0].labelKey)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {RANGES.map(({ value, labelKey }) => (
              <SelectItem key={value} value={value}>
                {t(labelKey)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" variant="outline" onClick={() => setSetupOpen(true)}>
          {t('dashboard.reports.connect')}
        </Button>
      </DashboardHeaderActions>

      {query.isError ? (
        <div role="alert" className="text-sm text-destructive">
          {getApiErrorMessage(query.error)}
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={() => {
              void query.refetch()
            }}
          >
            {t('common.try_again')}
          </Button>
        </div>
      ) : !report ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3 lg:gap-4">
            {counters.map(({ label, value }) => (
              <Card key={label} size="sm">
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    <h2>{label}</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-bold tracking-tight tabular-nums">
                  {value}
                </CardContent>
              </Card>
            ))}
          </div>

          {points.length > 1 ? (
            <Card size="sm">
              <CardContent>
                <ReportChart points={points} />
              </CardContent>
            </Card>
          ) : null}

          {report.links.length ? (
            <>
              <ReportLinksTable links={report.links} />
              <div className="grid gap-4 lg:grid-cols-2">
                <ReportTopTable
                  title={t('dashboard.referers')}
                  type="referer"
                  rows={report.referers}
                />
                <ReportTopTable
                  title={t('dashboard.metrics.country')}
                  type="country"
                  rows={report.countries}
                />
              </div>
            </>
          ) : (
            <output className="block py-6 text-center text-sm text-muted-foreground">
              {t('dashboard.no_visits')}
            </output>
          )}
          <p className="text-xs text-muted-foreground">{t('dashboard.reports.note')}</p>
        </>
      )}

      <CalSetupModal open={setupOpen} onOpenChange={setSetupOpen} />
    </div>
  )
}
