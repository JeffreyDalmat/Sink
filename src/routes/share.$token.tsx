import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { PublicReport } from '#shared/schemas/report'
import { ReportContent } from '@/components/dashboard/reports/ReportContent'
import { ReportRangeSelect } from '@/components/dashboard/reports/ReportRangeSelect'
import { Skeleton } from '@/components/ui/skeleton'
import { apiFetch } from '@/lib/api'
import { getRangeStart, type ReportRange } from '@/lib/report-range'

export const Route = createFileRoute('/share/$token')({
  ssr: false,
  head: () => ({ meta: [{ name: 'robots', content: 'noindex, nofollow' }] }),
  component: SharedReportPage,
})

function SharedReportPage() {
  const { t } = useTranslation()
  const { token } = Route.useParams()
  const [range, setRange] = useState<ReportRange>('90d')
  const from = getRangeStart(range)
  const query = useQuery({
    queryKey: ['shared-report', token, from],
    queryFn: () =>
      apiFetch<PublicReport>(`/api/share/${encodeURIComponent(token)}`, {
        query: { from },
        skipAuthRedirect: true,
      }),
    retry: false,
    placeholderData: (previous) => previous,
  })

  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 px-4 py-8">
      {query.isError ? (
        <p role="alert" className="py-16 text-center text-sm text-muted-foreground">
          {t('dashboard.reports.page_unavailable')}
        </p>
      ) : !query.data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <header className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-semibold">{query.data.folder}</h1>
            <ReportRangeSelect value={range} onChange={setRange} />
          </header>
          <ReportContent report={query.data.report} from={from} shared />
        </>
      )}
    </main>
  )
}
