import { useTranslation } from 'react-i18next'

import type { ReportPoint } from '#shared/utils/report-series'
import { Area } from '@/components/charts/area'
import { AreaChart } from '@/components/charts/area-chart'
import { Grid } from '@/components/charts/grid'
import { ChartTooltip } from '@/components/charts/tooltip'
import { XAxis } from '@/components/charts/x-axis'
import { YAxis } from '@/components/charts/y-axis'
import { ChartEffect } from '@/components/dashboard/ChartEffect'
import { useMediaQuery } from '@/hooks/use-media-query'
import { formatNumber } from '@/lib/number'

export function ReportChart({ points }: { points: ReportPoint[] }) {
  const { t, i18n } = useTranslation()
  const isDesktop = useMediaQuery('(min-width: 1024px)', true)
  const isTablet = useMediaQuery('(min-width: 640px)', true)

  return (
    <div aria-label={t('dashboard.reports.clicks')}>
      <AreaChart
        data={points.map((point) => ({ ...point }))}
        xDataKey="date"
        aspectRatio={isDesktop ? '4 / 1' : isTablet ? '2 / 1' : '16 / 10'}
        animationDuration={600}
        margin={{ top: 16, right: 16, bottom: 32, left: 40 }}
      >
        <Grid horizontal numTicksRows={3} />
        <Area
          dataKey="clicks"
          fill="var(--chart-1)"
          stroke="var(--chart-1)"
          fillOpacity={0.32}
          strokeWidth={2}
        />
        <YAxis numTicks={4} />
        <XAxis numTicks={isTablet ? 6 : 3} />
        <ChartTooltip
          rows={(point) => [
            {
              color: 'var(--chart-1)',
              label: t('dashboard.reports.clicks'),
              value: formatNumber(Number(point.clicks ?? 0), i18n.language),
            },
            {
              color: 'var(--chart-2)',
              label: t('dashboard.reports.bookings'),
              value: formatNumber(Number(point.bookings ?? 0), i18n.language),
            },
          ]}
        />
        <ChartEffect area />
      </AreaChart>
    </div>
  )
}
