import { z } from 'zod'

export const ReportQuerySchema = z.object({
  from: z.iso.date().optional().describe('First UTC day to include. Omit for the full history.'),
})

export interface Report {
  /** First UTC day with a recorded click or booking, whatever the requested range. */
  since: string | null
  days: { day: string; clicks: number; bookings: number }[]
  /** `slug` is null for bookings that did not come from a short link. */
  links: { slug: string | null; clicks: number; bookings: number }[]
  referers: { name: string; clicks: number }[]
  countries: { name: string; clicks: number }[]
}

export interface CalWebhookSetup {
  url: string
  secret: string
}
