import { z } from 'zod'

export const bookCategories = {
  All: { label: 'الكل' },
  Spiritual: { label: 'تنمية روحية', sourceId: 200217 },
  childern__muslim: { label: 'الطفل المسلم', sourceId: 398217 },
  doctrine: { label: 'العقيدة', sourceId: 192525 },
  Biography: { label: 'السيرة النبوية', sourceId: 795 },
} as const

export type BookCategory = keyof typeof bookCategories

export const bookIdSchema = z.string().regex(/^[1-9]\d{0,9}$/)
export const bookSchema = z.object({
  id: bookIdSchema,
  title: z.string().min(1),
  author: z.string(),
  description: z.string(),
  image: z.url().nullable(),
  files: z.array(z.object({ url: z.url(), label: z.string(), size: z.string() })),
})

export const bookPageSchema = z.object({
  items: z.array(bookSchema),
  pages: z.int().nonnegative(),
})

export type Book = z.infer<typeof bookSchema>
export type BookPage = z.infer<typeof bookPageSchema>
