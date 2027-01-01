import { defineHandler, defineRouteMeta } from 'nitro'

import { DeleteUtmTemplateSchema } from '#shared/schemas/utm-template'

import { deleteUtmTemplate } from '../../services/utm-templates'
import { parseValidatedBody } from '../../utils/validation'

defineRouteMeta({
  openAPI: {
    description: 'Delete a UTM template by name',
    security: [{ bearerAuth: [] }],
  },
})

export default defineHandler(async (event) => {
  const { name } = await parseValidatedBody(event, DeleteUtmTemplateSchema)
  await deleteUtmTemplate(event, name)
  return { name }
})
