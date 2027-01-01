import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Booking, BookingOutcome } from '#shared/schemas/report'
import { toast } from '#shared/utils/browser-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { apiFetch, getApiErrorMessage } from '@/lib/api'
import { parseEuros } from '@/lib/money'

const OUTCOMES = {
  pending: 'dashboard.reports.outcome_pending',
  attended: 'dashboard.reports.outcome_attended',
  won: 'dashboard.reports.outcome_won',
  lost: 'dashboard.reports.outcome_lost',
} as const

type OutcomeValue = keyof typeof OUTCOMES

export function BookingsTable() {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const bookings = useQuery({
    queryKey: ['reports', 'bookings'],
    queryFn: () => apiFetch<Booking[]>('/api/reports/bookings'),
  })
  const save = useMutation({
    mutationFn: (body: BookingOutcome) =>
      apiFetch('/api/reports/bookings', { method: 'PUT', body }),
    onError: (error) => toast.error(getApiErrorMessage(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['reports'] }),
  })

  if (bookings.isError)
    return (
      <p role="alert" className="text-sm text-destructive">
        {getApiErrorMessage(bookings.error)}
      </p>
    )
  if (!bookings.data?.length) return null

  const saveAmount = (booking: Booking, input: HTMLInputElement) => {
    const amount = input.value.trim() ? parseEuros(input.value) : null
    if (input.value.trim() && amount === null) {
      toast.error(t('dashboard.reports.amount_invalid'))
      return
    }
    if (amount !== booking.amount) save.mutate({ uid: booking.uid, outcome: 'won', amount })
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>{t('dashboard.reports.booked_calls')}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('dashboard.reports.call')}</TableHead>
              <TableHead>{t('dashboard.reports.origin')}</TableHead>
              <TableHead>{t('dashboard.reports.outcome')}</TableHead>
              <TableHead>{t('dashboard.reports.amount')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bookings.data.map((booking) => {
              const date = new Date((booking.startsAt ?? booking.createdAt) * 1000)
              const label = new Intl.DateTimeFormat(i18n.language, {
                dateStyle: 'medium',
                timeStyle: booking.startsAt ? 'short' : undefined,
              }).format(date)
              const outcome: OutcomeValue = booking.outcome ?? 'pending'
              return (
                <TableRow key={booking.uid}>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <span className="tabular-nums">{label}</span>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        nativeButton={false}
                        render={
                          <a
                            aria-label={`${t('dashboard.reports.open_cal')}: ${label}`}
                            href={`https://app.cal.com/booking/${encodeURIComponent(booking.uid)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          />
                        }
                      >
                        <ExternalLink aria-hidden="true" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-48 truncate" title={booking.slug ?? undefined}>
                    {booking.name || booking.slug || t('dashboard.reports.direct')}
                  </TableCell>
                  <TableCell>
                    <Select
                      value={outcome}
                      onValueChange={(value) => {
                        if (!value || value === outcome) return
                        save.mutate({
                          uid: booking.uid,
                          outcome: value === 'pending' ? null : value,
                          amount: value === 'won' ? booking.amount : null,
                        })
                      }}
                    >
                      <SelectTrigger
                        size="sm"
                        aria-label={`${t('dashboard.reports.outcome')}: ${label}`}
                      >
                        <SelectValue>{t(OUTCOMES[outcome])}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(OUTCOMES) as OutcomeValue[]).map((value) => (
                          <SelectItem key={value} value={value}>
                            {t(OUTCOMES[value])}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    {outcome === 'won' ? (
                      <Input
                        key={booking.amount}
                        className="w-28"
                        inputMode="decimal"
                        placeholder="1500"
                        aria-label={`${t('dashboard.reports.amount')}: ${label}`}
                        defaultValue={booking.amount === null ? '' : booking.amount / 100}
                        onBlur={(event) => saveAmount(booking, event.target)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') event.currentTarget.blur()
                        }}
                      />
                    ) : (
                      '–'
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
