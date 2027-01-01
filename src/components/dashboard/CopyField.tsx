import { Check, Copy } from 'lucide-react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import { toast } from '#shared/utils/browser-toast'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useCopyFeedback } from '@/lib/clipboard'

export function CopyField({ label, value }: { label: string; value: string }) {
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
