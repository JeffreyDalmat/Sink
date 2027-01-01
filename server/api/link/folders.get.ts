import { defineHandler, defineRouteMeta } from 'nitro'

import { listFolders } from '../../services/link-store'

defineRouteMeta({
  openAPI: {
    description: 'List folders currently used by links',
    security: [{ bearerAuth: [] }],
  },
})

export default defineHandler((event) => listFolders(event))
