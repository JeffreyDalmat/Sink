import { defineHandler, defineRouteMeta } from 'nitro'

import { MoveLinksSchema } from '#shared/schemas/link'

import { moveLinks, normalizeSlug } from '../../services/link-store'
import { assertLinkWritesAllowed } from '../../utils/link-processing'
import { parseValidatedBody } from '../../utils/validation'

defineRouteMeta({
  openAPI: {
    description: 'File links in a folder, or unfile them with an empty folder name',
    security: [{ bearerAuth: [] }],
  },
})

export default defineHandler(async (event) => {
  assertLinkWritesAllowed(event, 'move')
  const { slugs, folder } = await parseValidatedBody(event, MoveLinksSchema)
  const moved = await moveLinks(
    event,
    slugs.map((slug) => normalizeSlug(event, slug)),
    folder || null,
  )
  return { slugs: moved, folder }
})
