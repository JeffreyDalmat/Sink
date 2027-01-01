import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { SharedReport } from '#shared/schemas/report'
import type { LinkFolder } from '#shared/types/link'
import { toast } from '#shared/utils/browser-toast'
import { CopyField } from '@/components/dashboard/CopyField'
import { ResponsiveModal } from '@/components/ResponsiveModal'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { apiFetch, getApiErrorMessage } from '@/lib/api'

import { RevokeShareDialog } from './RevokeShareDialog'

const API_PATH = '/api/reports/shares'

interface ClientReportsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  folders: LinkFolder[]
}

export function ClientReportsModal({ open, onOpenChange, folders }: ClientReportsModalProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [folder, setFolder] = useState('')
  const [revoking, setRevoking] = useState<SharedReport | null>(null)
  const shares = useQuery({
    queryKey: ['reports', 'shares'],
    queryFn: () => apiFetch<SharedReport[]>(API_PATH),
    enabled: open,
  })
  const change = useMutation({
    mutationFn: (request: { method: 'POST' | 'DELETE'; body: Record<string, string> }) =>
      apiFetch<SharedReport[]>(API_PATH, request),
    onSuccess: () => {
      setFolder('')
      return queryClient.invalidateQueries({ queryKey: ['reports'] })
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  })
  const shared = shares.data ?? []
  const available = folders.filter(({ name }) => !shared.some((item) => item.folder === name))

  return (
    <>
      <ResponsiveModal
        open={open}
        onOpenChange={onOpenChange}
        title={t('dashboard.reports.clients')}
        description={t('dashboard.reports.clients_description')}
        footer={
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            {t('common.close')}
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <Select value={folder} onValueChange={(value) => setFolder(value ?? '')}>
              <SelectTrigger className="min-w-0 flex-1" aria-label={t('links.folder.label')}>
                <SelectValue>{folder || t('dashboard.reports.choose_folder')}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {available.map(({ name }) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              disabled={!folder || change.isPending}
              onClick={() => change.mutate({ method: 'POST', body: { folder } })}
            >
              {t('dashboard.reports.create_page')}
            </Button>
          </div>

          {shares.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {getApiErrorMessage(shares.error)}
            </p>
          ) : null}

          <Accordion>
            {shared.map((share) => (
              <AccordionItem key={share.token} value={share.token}>
                <AccordionTrigger>{share.folder}</AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-4 p-1">
                    <CopyField
                      label={t('dashboard.reports.page_address')}
                      value={`${window.location.origin}${share.path}`}
                    />
                    <p className="text-sm text-muted-foreground">
                      {t('dashboard.reports.client_cal')}
                    </p>
                    <CopyField label={t('dashboard.reports.url')} value={share.url} />
                    <CopyField label={t('dashboard.reports.secret')} value={share.secret} />
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => setRevoking(share)}
                    >
                      {t('dashboard.reports.revoke')}
                    </Button>
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </ResponsiveModal>

      <RevokeShareDialog
        open={revoking !== null}
        folder={revoking?.folder ?? ''}
        onOpenChange={(next) => {
          if (!next) setRevoking(null)
        }}
        onConfirm={() => {
          if (revoking) change.mutate({ method: 'DELETE', body: { token: revoking.token } })
        }}
      />
    </>
  )
}
