import { useTranslation } from 'react-i18next'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { REPORT_RANGES, type ReportRange } from '@/lib/report-range'

export function ReportRangeSelect({
  value,
  onChange,
}: {
  value: ReportRange
  onChange: (value: ReportRange) => void
}) {
  const { t } = useTranslation()

  return (
    <Select value={value} onValueChange={(next) => next && onChange(next)}>
      <SelectTrigger aria-label={t('dashboard.date_range')}>
        <SelectValue>{t(REPORT_RANGES[value])}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {(Object.keys(REPORT_RANGES) as ReportRange[]).map((range) => (
          <SelectItem key={range} value={range}>
            {t(REPORT_RANGES[range])}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
