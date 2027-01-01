import { defineHandler, defineRouteMeta } from 'nitro'

import { listUtmTemplates } from '../../services/utm-templates'

defineRouteMeta({
  openAPI: {
    description: 'List saved UTM templates',
    security: [{ bearerAuth: [] }],
  },
})

export default defineHandler((event) => listUtmTemplates(event))
