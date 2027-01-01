import { z } from 'zod'

const UtmTemplateNameSchema = z.string().trim().min(1).max(64)
const UtmValueSchema = z.string().trim().max(256).default('')

export const UtmTemplateSchema = z.object({
  name: UtmTemplateNameSchema,
  source: UtmValueSchema,
  medium: UtmValueSchema,
  campaign: UtmValueSchema,
  term: UtmValueSchema,
  content: UtmValueSchema,
})

export const DeleteUtmTemplateSchema = z.object({ name: UtmTemplateNameSchema })

export type UtmTemplate = z.infer<typeof UtmTemplateSchema>
