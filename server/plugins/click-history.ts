import { definePlugin } from 'nitro'

import { syncClickHistory } from '../services/click-history'

export default definePlugin((nitroApp) => {
  nitroApp.hooks.hook('cloudflare:scheduled', async (event) => {
    await syncClickHistory(event.env as Cloudflare.Env)
  })
})
