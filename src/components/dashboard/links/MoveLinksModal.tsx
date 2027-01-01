import { LoaderCircle } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { toast } from '#shared/utils/browser-toast'
import { ResponsiveModal } from '@/components/ResponsiveModal'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { apiFetch, getApiErrorMessage } from '@/lib/api'
import { useLinksStore } from '@/stores/useLinksStore'
import type { DashboardLink } from '@/types/dashboard-links'

import { FolderInput } from './FolderInput'

interface MoveLinksModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  links: DashboardLink[]
  onMoved: () => void
}

export function MoveLinksModal({ open, onOpenChange, links, onMoved }: MoveLinksModalProps) {
  const { t } = useTranslation()
  const notifyLinkUpdate = useLinksStore((state) => state.notifyLinkUpdate)
  const [folder, setFolder] = useState('')
  const [saving, setSaving] = useState(false)
  const formId = `move-links-${useId()}`

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && saving) return
    if (!nextOpen) setFolder('')
    onOpenChange(nextOpen)
  }

  const handleSubmit = async () => {
    if (saving || !links.length) return
    setSaving(true)
    try {
      const name = folder.trim()
      const response = await apiFetch<{ slugs: string[] }>('/api/link/folder', {
        method: 'POST',
        body: { slugs: links.map((link) => link.slug), folder: name },
      })
      const moved = new Set(response.slugs)
      for (const link of links) {
        if (moved.has(link.slug)) notifyLinkUpdate({ ...link, folder: name || undefined }, 'edit')
      }
      toast.success(t('links.folder.moved', { count: moved.size }))
      setFolder('')
      onOpenChange(false)
      onMoved()
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={handleOpenChange}
      title={t('links.folder.move')}
      description={t('links.folder.move_description')}
      preventClose={saving}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={saving}
            onClick={() => handleOpenChange(false)}
          >
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={formId} disabled={saving} aria-busy={saving}>
            {saving ? (
              <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />
            ) : null}
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault()
          void handleSubmit()
        }}
      >
        <Field>
          <FieldLabel htmlFor={`${formId}-folder`}>{t('links.folder.label')}</FieldLabel>
          <FolderInput
            id={`${formId}-folder`}
            value={folder}
            disabled={saving}
            onChange={setFolder}
          />
        </Field>
      </form>
    </ResponsiveModal>
  )
}
