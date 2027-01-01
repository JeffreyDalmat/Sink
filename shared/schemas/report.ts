import { z } from 'zod'

export const ReportQuerySchema = z.object({
  folder: z.string().trim().min(1).max(64).optional(),
  from: z.iso.date().optional().describe('First UTC day to include. Omit for the full history.'),
})

export const BookingOutcomeSchema = z.object({
  uid: z.string().min(1).max(255),
  outcome: z.enum(['attended', 'won', 'lost']).nullable(),
  amount: z.number().int().min(0).max(10_000_000_000).nullable().describe('Deal value in cents.'),
})

export type BookingOutcome = z.infer<typeof BookingOutcomeSchema>

export interface Booking extends BookingOutcome {
  slug: string | null
  name: string
  eventType: string
  startsAt: number | null
  createdAt: number
}

export const SharedReportFolderSchema = z.object({ folder: z.string().trim().min(1).max(64) })
export const SharedReportTokenSchema = z.object({ token: z.string().regex(/^[\w-]{16,64}$/) })

export interface SharedReport extends CalWebhookSetup {
  folder: string
  /** Path of the public page. */
  path: string
  token: string
}

export interface PublicReport {
  folder: string
  report: Report
}

export interface ReportLink {
  slug: string | null
  name: string
  clicks: number
  bookings: number
  /** Signed deals and their value in cents. Never set on shared reports. */
  won?: number
  revenue?: number
}

export interface Report {
  /** First UTC day with a recorded click or booking, whatever the requested range. */
  since: string | null
  days: { day: string; clicks: number; bookings: number }[]
  /** `slug` is null for bookings that did not come from a short link. */
  links: ReportLink[]
  referers: { name: string; clicks: number }[]
  countries: { name: string; clicks: number }[]
}

export interface CalWebhookSetup {
  url: string
  secret: string
}
