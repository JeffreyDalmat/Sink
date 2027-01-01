import { defineHandler, defineRouteMeta } from 'nitro'

import { UtmTemplateSchema } from '#shared/schemas/utm-template'

import { saveUtmTemplate } from '../../services/utm-templates'
import { parseValidatedBody } from '../../utils/validation'

defineRouteMeta({
  openAPI: {
    description: 'Create a UTM template, or replace the one with the same name',
    security: [{ bearerAuth: [] }],
  },
})

export default defineHandler(async (event) => {
  const template = await parseValidatedBody(event, UtmTemplateSchema)
  await saveUtmTemplate(event, template)
  return template
})
