import { z } from 'zod';
import { SkuSet } from '../../../common/enums';
import { SkuSetSchema } from '../../skus/dto/sku-fields.schemas';
import { SKU_ID_EXAMPLE } from '../../skus/dto/sku.dto';
import { SKU_PRICING_LIMITS } from '../sku-pricing.constants';

/** Общие поля цен и продаж SKU. */

export const PRICING_SKU_EXAMPLE = {
  sku_id: SKU_ID_EXAMPLE,
  sku_code: '101010102-00005',
  sku_name: 'Hydrolife_Вода Eco без газа 1,5л',
  sets: [SkuSet.Kvi, SkuSet.Top],
};

export const pricingSkuFields = {
  sku_id: z
    .uuid()
    .meta({ description: 'Id SKU.', example: PRICING_SKU_EXAMPLE.sku_id }),
  sku_code: z.string().meta({
    description: 'Код SKU (SAP или `M-…`).',
    example: PRICING_SKU_EXAMPLE.sku_code,
  }),
  sku_name: z.string().meta({
    description: 'Наименование SKU.',
    example: PRICING_SKU_EXAMPLE.sku_name,
  }),
  sets: z.array(SkuSetSchema).meta({
    description: 'Наборы SKU; пустой список — ни в одном.',
    example: PRICING_SKU_EXAMPLE.sets,
  }),
};

export const priceSumField = (description: string, example: number) =>
  z
    .int()
    .positive()
    .max(SKU_PRICING_LIMITS.PRICE_MAX)
    .meta({ description, example });

export const updatedAtField = () =>
  z.iso.datetime({ offset: true }).nullable().meta({
    description: 'Когда изменено (ISO 8601); `null` — значения ещё нет.',
    example: '2026-12-24T09:30:00.000Z',
  });
