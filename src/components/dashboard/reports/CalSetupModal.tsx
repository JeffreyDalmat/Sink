import { useQuery } from '@tanstack/react-query'
import { Check, Copy } from 'lucide-react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import type { CalWebhookSetup } from '#shared/schemas/report'
import { toast } from '#shared/utils/browser-toast'
import { ResponsiveModal } from '@/components/ResponsiveModal'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { apiFetch, getApiErrorMessage } from '@/lib/api'
import { useCopyFeedback } from '@/lib/clipboard'

function CopyField({ label, value }: { label: string; value: string }) {
  const { t } = useTranslation()
  const id = useId()
  const { copied, copy } = useCopyFeedback(1400)
  const Icon = copied ? Check : Copy

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex gap-2">
        <Input id={id} value={value} readOnly onFocus={(event) => event.target.select()} />
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={!value}
          aria-label={`${t('dashboard.reports.copy')}: ${label}`}
          onClick={() => {
            void copy(value).then((ok) => {
              if (!ok) toast.error(t('dashboard.reports.copy_failed'))
            })
          }}
        >
          <Icon aria-hidden="true" />
        </Button>
      </div>
    </Field>
  )
}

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
