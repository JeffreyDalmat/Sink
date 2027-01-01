import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import type { CalWebhookSetup } from '#shared/schemas/report'
import { CopyField } from '@/components/dashboard/CopyField'
import { ResponsiveModal } from '@/components/ResponsiveModal'
import { Button } from '@/components/ui/button'
import { apiFetch, getApiErrorMessage } from '@/lib/api'

export function CalSetupModal({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const setup = useQuery({
    queryKey: ['reports', 'cal'],
    queryFn: () => apiFetch<CalWebhookSetup>('/api/reports/cal'),
    enabled: open,
  })

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={onOpenChange}
      title={t('dashboard.reports.connect')}
      description={t('dashboard.reports.connect_description')}
      footer={
        <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
          {t('common.close')}
        </Button>
      }
    >
      {setup.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {getApiErrorMessage(setup.error)}
        </p>
      ) : (
        <div className="space-y-4">
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>{t('dashboard.reports.step_open')}</li>
            <li>{t('dashboard.reports.step_paste')}</li>
            <li>{t('dashboard.reports.step_events')}</li>
          </ol>
          <CopyField label={t('dashboard.reports.url')} value={setup.data?.url ?? ''} />
          <CopyField label={t('dashboard.reports.secret')} value={setup.data?.secret ?? ''} />
        </div>
      )}
    </ResponsiveModal>
  )
}
