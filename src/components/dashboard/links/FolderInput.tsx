import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import type { LinkFolder } from '#shared/types/link'
import { Input } from '@/components/ui/input'
import { apiFetch } from '@/lib/api'
import { useLinksStore } from '@/stores/useLinksStore'

interface FolderInputProps {
  id: string
  value: string
  disabled?: boolean
  onChange: (value: string) => void
}

/** Suggests existing folders. Typing a new name creates the folder when the link is saved. */
export function FolderInput({ id, value, disabled, onChange }: FolderInputProps) {
  const { t } = useTranslation()
  const revision = useLinksStore((state) => state.revision)
  const listId = `folder-suggestions-${useId()}`
  const { data: folders = [] } = useQuery({
    queryKey: ['link-folders', revision],
    queryFn: () => apiFetch<LinkFolder[]>('/api/link/folders'),
  })

  return (
    <>
      <Input
        id={id}
        value={value}
        list={listId}
        maxLength={64}
        disabled={disabled}
        autoComplete="off"
        placeholder={t('links.folder.placeholder')}
        onChange={(event) => onChange(event.target.value)}
      />
      <datalist id={listId}>
        {folders.map((folder) => (
          <option key={folder.name} value={folder.name}>
            {folder.name}
          </option>
        ))}
      </datalist>
    </>
  )
}
