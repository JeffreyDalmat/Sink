import { defineHandler, defineRouteMeta } from 'nitro'

import { listBookings } from '../../services/conversions'

defineRouteMeta({
  openAPI: {
    description: 'List recent bookings with their outcome',
    security: [{ bearerAuth: [] }],
  },
})

export default defineHandler((event) => listBookings(event))
