import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Eraser } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { UtmTemplate } from '#shared/schemas/utm-template'
import { toast } from '#shared/utils/browser-toast'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { apiFetch, getApiErrorMessage } from '@/lib/api'

const QUERY_KEY = ['utm-templates']
const API_PATH = '/api/utm-templates'

export type UtmValues = Omit<UtmTemplate, 'name'>

interface UtmTemplatePickerProps {
  idPrefix: string
  values: UtmValues
  onSelect: (values: UtmValues) => void
}

export function UtmTemplatePicker({ idPrefix, values, onSelect }: UtmTemplatePickerProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const templates = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => apiFetch<UtmTemplate[]>(API_PATH),
  })
  const options = templates.data ?? []
  const trimmedName = name.trim()
  const canSave = Boolean(trimmedName) && Object.values(values).some((value) => value.trim())

  async function run(action: () => Promise<unknown>, nextSelected: string, message: string) {
    if (busy) return
    setBusy(true)
    try {
      await action()
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY })
      setSelected(nextSelected)
      setName(nextSelected)
      toast.success(message)
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  const save = () => {
    if (!canSave) return
    void run(
      () => apiFetch(API_PATH, { method: 'POST', body: { name: trimmedName, ...values } }),
      trimmedName,
      t('links.form.utm_template_saved'),
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-utm-template`}>{t('links.form.utm_template')}</FieldLabel>
        <div className="flex items-center gap-2">
          <Select
            value={selected}
            disabled={!options.length}
            onValueChange={(next) => {
              const template = options.find((item) => item.name === next)
              if (!template) return
              setSelected(template.name)
              setName(template.name)
              onSelect(template)
            }}
          >
            <SelectTrigger id={`${idPrefix}-utm-template`} className="min-w-0 flex-1">
              <SelectValue>
                <span className="truncate">
                  {selected ||
                    t(
                      options.length
                        ? 'links.form.utm_template_choose'
                        : 'links.form.utm_template_empty',
                    )}
                </span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {options.map((item) => (
                <SelectItem key={item.name} value={item.name}>
                  <span className="truncate">{item.name}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selected ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={busy}
              aria-label={t('links.form.utm_template_delete')}
              title={t('links.form.utm_template_delete')}
              onClick={() => {
                void run(
                  () => apiFetch(API_PATH, { method: 'DELETE', body: { name: selected } }),
                  '',
                  t('links.form.utm_template_deleted'),
                )
              }}
            >
              <Eraser aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </Field>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-utm-template-name`}>
          {t('links.form.utm_template_name')}
        </FieldLabel>
        <div className="flex items-center gap-2">
          <Input
            id={`${idPrefix}-utm-template-name`}
            value={name}
            maxLength={64}
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              // Enter here saves the template instead of applying the UTM form.
              event.preventDefault()
              save()
            }}
          />
          <Button type="button" variant="secondary" disabled={busy || !canSave} onClick={save}>
            {t('links.form.utm_template_save')}
          </Button>
        </div>
      </Field>
    </div>
  )
}
