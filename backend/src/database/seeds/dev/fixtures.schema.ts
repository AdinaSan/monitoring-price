import { z } from 'zod';

/** Формы JSON из tools/excel-fixtures (см. README: поля snake_case, цены в сумах). */
export const skuRowSchema = z.object({
  sap_code: z.string().min(1),
  name: z.string().min(1),
  km: z.number().int().nullable(),
  group: z.enum(['dry', 'non-food', 'fresh']).nullable(),
  purchase_price: z.number().nonnegative(),
  excel_row: z.number().int().positive(),
});

export const basketItemRowSchema = z.object({
  sap_code: z.string().min(1),
  sales_qty: z.number().nonnegative(),
  our_price: z.number().int().positive(),
  our_regular_price: z.number().int().positive().nullable(),
  our_promo_until: z.iso.date().nullable(),
});

export const competitorRowSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(['chain', 'bazaar']),
});

export const ourStorePriceRowSchema = z.object({
  sap_code: z.string().min(1),
  store_code: z.string().min(1),
  price: z.number().int().positive(),
});

export const storePairRowSchema = z.object({
  bazaar: z.string().min(1),
  bazaar_header: z.string().min(1),
  our_store_code: z.string().min(1),
});

export const metaSchema = z.object({
  sales_period_header: z.string().min(1),
});

export type SkuRow = z.infer<typeof skuRowSchema>;
export type BasketItemRow = z.infer<typeof basketItemRowSchema>;
export type CompetitorRow = z.infer<typeof competitorRowSchema>;
export type OurStorePriceRow = z.infer<typeof ourStorePriceRowSchema>;
export type StorePairRow = z.infer<typeof storePairRowSchema>;
export type MetaRow = z.infer<typeof metaSchema>;
