import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import type { MetricField } from '#shared/schemas/analytics'
import type { Report } from '#shared/schemas/report'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatMetricLabel } from '@/lib/geo-chart'
import { formatEuros } from '@/lib/money'
import { formatNumber, formatPercent } from '@/lib/number'

export function ReportLinksTable({
  links,
  shared = false,
}: {
  links: Report['links']
  /** Shared pages have no dashboard to link to and no deal values. */
  shared?: boolean
}) {
  const { t, i18n } = useTranslation()
  const number = (value: number) => formatNumber(value, i18n.language)

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>{t('dashboard.reports.by_link')}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('nav.links')}</TableHead>
              <TableHead className="text-right">{t('dashboard.reports.clicks')}</TableHead>
              <TableHead className="text-right">{t('dashboard.reports.bookings')}</TableHead>
              <TableHead className="text-right">{t('dashboard.reports.rate')}</TableHead>
              {shared ? null : (
                <>
                  <TableHead className="text-right">{t('dashboard.reports.won')}</TableHead>
                  <TableHead className="text-right">{t('dashboard.reports.revenue')}</TableHead>
                </>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {links.map(({ slug, name, clicks, bookings, won = 0, revenue = 0 }) => (
              <TableRow key={slug ?? ''}>
                <TableCell className="max-w-48 truncate sm:max-w-80" title={slug ?? undefined}>
                  {slug === null ? (
                    <span className="text-muted-foreground">{t('dashboard.reports.direct')}</span>
                  ) : shared ? (
                    name || slug
                  ) : (
                    <Link to="/dashboard/link" search={{ slug }} className="hover:underline">
                      {name || slug}
                    </Link>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {slug === null ? '–' : number(clicks)}
                </TableCell>
                <TableCell className="text-right tabular-nums">{number(bookings)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {clicks ? formatPercent((bookings / clicks) * 100, i18n.language) : '–'}
                </TableCell>
                {shared ? null : (
                  <>
                    <TableCell className="text-right tabular-nums">{number(won)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatEuros(revenue, i18n.language)}
                    </TableCell>
                  </>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

export function ReportTopTable({
  title,
  type,
  rows,
}: {
  title: string
  type: Extract<MetricField, 'referer' | 'country'>
  rows: Report['referers']
}) {
  const { t, i18n } = useTranslation()

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableBody>
            {rows.map(({ name, clicks }) => (
              <TableRow key={name}>
                <TableCell className="max-w-40 truncate">
                  {formatMetricLabel(name, type, i18n.language, t('dashboard.none'))}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatNumber(clicks, i18n.language)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
