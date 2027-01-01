import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { CopyField } from '@/components/dashboard/CopyField'
import { ResponsiveModal } from '@/components/ResponsiveModal'
import { Button } from '@/components/ui/button'
import { apiFetch, getApiErrorMessage } from '@/lib/api'

export function AssistantModal({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const token = useQuery({
    queryKey: ['reports', 'assistant'],
    queryFn: () => apiFetch<{ token: string }>('/api/reports/assistant'),
    enabled: open,
  })

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={onOpenChange}
      title={t('dashboard.reports.assistant')}
      description={t('dashboard.reports.assistant_description')}
      footer={
        <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
          {t('common.close')}
        </Button>
      }
    >
      {token.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {getApiErrorMessage(token.error)}
        </p>
      ) : (
        <div className="space-y-4">
          <CopyField
            label={t('dashboard.reports.host')}
            value={typeof window === 'undefined' ? '' : window.location.host}
          />
          <CopyField label={t('dashboard.reports.token')} value={token.data?.token ?? ''} />
        </div>
      )}
    </ResponsiveModal>
  )
}
