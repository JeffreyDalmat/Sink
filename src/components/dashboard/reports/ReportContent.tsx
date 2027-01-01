import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import type { Report } from '#shared/schemas/report'
import { buildReportSeries, daysAgo } from '#shared/utils/report-series'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatEuros } from '@/lib/money'
import { formatNumber, formatPercent } from '@/lib/number'
import { cn } from '@/lib/utils'

import { ReportChart } from './ReportChart'
import { ReportLinksTable, ReportTopTable } from './ReportTables'

interface ReportContentProps {
  report: Report
  from?: string
  shared?: boolean
  children?: React.ReactNode
}

export function ReportContent({ report, from, shared = false, children }: ReportContentProps) {
  const { t, i18n } = useTranslation()
  const points = useMemo(() => {
    if (!report.since) return []
    // Start at the first recorded day rather than drawing months without data.
    const start = from && from > report.since ? from : report.since
    return buildReportSeries(report.days, start, daysAgo(0))
  }, [report, from])

  const clicks = points.reduce((sum, point) => sum + point.clicks, 0)
  const bookings = points.reduce((sum, point) => sum + point.bookings, 0)
  const won = report.links.reduce((sum, link) => sum + (link.won ?? 0), 0)
  const revenue = report.links.reduce((sum, link) => sum + (link.revenue ?? 0), 0)
  const counters = [
    { label: t('dashboard.reports.clicks'), value: formatNumber(clicks, i18n.language) },
    { label: t('dashboard.reports.bookings'), value: formatNumber(bookings, i18n.language) },
    ...(shared
      ? [
          {
            label: t('dashboard.reports.rate'),
            value: clicks ? formatPercent((bookings / clicks) * 100, i18n.language) : '–',
          },
        ]
      : [
          { label: t('dashboard.reports.won'), value: formatNumber(won, i18n.language) },
          { label: t('dashboard.reports.revenue'), value: formatEuros(revenue, i18n.language) },
        ]),
  ]

  return (
    <>
      <div
        className={cn('grid gap-3 lg:gap-4', shared ? 'grid-cols-3' : 'grid-cols-2 lg:grid-cols-4')}
      >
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

      {children}

      {report.links.length ? (
        <>
          <ReportLinksTable links={report.links} shared={shared} />
          <div className="grid gap-4 lg:grid-cols-2">
            <ReportTopTable title={t('dashboard.referers')} type="referer" rows={report.referers} />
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
  )
}
