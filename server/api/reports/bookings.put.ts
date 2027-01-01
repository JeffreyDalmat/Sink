import { defineHandler, defineRouteMeta } from 'nitro'
import { createError } from 'nitro/h3'

import { BookingOutcomeSchema } from '#shared/schemas/report'

import { setBookingOutcome } from '../../services/conversions'
import { parseValidatedBody } from '../../utils/validation'

defineRouteMeta({
  openAPI: {
    description: 'Record what came of a booking',
    security: [{ bearerAuth: [] }],
  },
})

export default defineHandler(async (event) => {
  const outcome = await parseValidatedBody(event, BookingOutcomeSchema)
  if (!(await setBookingOutcome(event, outcome)))
    throw createError({ status: 404, statusText: 'Booking not found' })
  return outcome
})
