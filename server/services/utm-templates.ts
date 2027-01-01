import { asc, eq } from 'drizzle-orm'
import type { H3Event } from 'nitro/h3'

import type { UtmTemplate } from '#shared/schemas/utm-template'

import { utmTemplates } from '../database/schema'
import { getRequestDrizzle } from '../utils/bindings'

export async function listUtmTemplates(event: H3Event): Promise<UtmTemplate[]> {
  return getRequestDrizzle(event).select().from(utmTemplates).orderBy(asc(utmTemplates.name))
}

/** Saving under an existing name replaces that template. */
export async function saveUtmTemplate(event: H3Event, template: UtmTemplate): Promise<void> {
  const { name: _name, ...values } = template
  await getRequestDrizzle(event)
    .insert(utmTemplates)
    .values(template)
    .onConflictDoUpdate({ target: utmTemplates.name, set: values })
}

export async function deleteUtmTemplate(event: H3Event, name: string): Promise<void> {
  await getRequestDrizzle(event).delete(utmTemplates).where(eq(utmTemplates.name, name))
}
