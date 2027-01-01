import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Settings2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Report } from '#shared/schemas/report'
import type { LinkFolder } from '#shared/types/link'
import { DashboardHeaderActions } from '@/components/dashboard/DashboardHeaderActions'
import { AssistantModal } from '@/components/dashboard/reports/AssistantModal'
import { BookingsTable } from '@/components/dashboard/reports/BookingsTable'
import { CalSetupModal } from '@/components/dashboard/reports/CalSetupModal'
import { ClientReportsModal } from '@/components/dashboard/reports/ClientReportsModal'
import { ReportContent } from '@/components/dashboard/reports/ReportContent'
import { ReportRangeSelect } from '@/components/dashboard/reports/ReportRangeSelect'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { apiFetch, getApiErrorMessage } from '@/lib/api'
import { getRangeStart, type ReportRange } from '@/lib/report-range'

export const Route = createFileRoute('/dashboard/reports')({
  ssr: false,
  component: ReportsPage,
})

const OWN_LINKS = ''

function ReportsPage() {
  const { t } = useTranslation()
  const [range, setRange] = useState<ReportRange>('365d')
  const [folder, setFolder] = useState(OWN_LINKS)
  const [modal, setModal] = useState<'cal' | 'clients' | 'assistant' | null>(null)
  const from = getRangeStart(range)
  const query = useQuery({
    queryKey: ['reports', 'data', folder, from],
    queryFn: () =>
      apiFetch<Report>('/api/reports', { query: { from, folder: folder || undefined } }),
  })
  const folders = useQuery({
    queryKey: ['link-folders', 'reports'],
    queryFn: () => apiFetch<LinkFolder[]>('/api/link/folders'),
  })
  const modalProps = (name: typeof modal) => ({
    open: modal === name,
    onOpenChange: (open: boolean) => setModal(open ? name : null),
  })

  return (
    <div className="space-y-4">
      <h1 className="sr-only">{t('nav.reports')}</h1>
      <DashboardHeaderActions>
        <Select value={folder} onValueChange={(value) => setFolder(value ?? OWN_LINKS)}>
          <SelectTrigger className="max-w-44" aria-label={t('links.folder.label')}>
            <SelectValue>{folder || t('dashboard.reports.own_links')}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={OWN_LINKS}>{t('dashboard.reports.own_links')}</SelectItem>
            {folders.data?.map(({ name }) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <ReportRangeSelect value={range} onChange={setRange} />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={t('dashboard.reports.settings')}
              />
            }
          >
            <Settings2 aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            <DropdownMenuItem onClick={() => setModal('clients')}>
              {t('dashboard.reports.clients')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setModal('cal')}>
              {t('dashboard.reports.connect')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setModal('assistant')}>
              {t('dashboard.reports.assistant')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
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
      ) : !query.data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <ReportContent report={query.data} from={from}>
          {folder === OWN_LINKS ? <BookingsTable /> : null}
        </ReportContent>
      )}

      <ClientReportsModal {...modalProps('clients')} folders={folders.data ?? []} />
      <CalSetupModal {...modalProps('cal')} />
      <AssistantModal {...modalProps('assistant')} />
    </div>
  )
}
