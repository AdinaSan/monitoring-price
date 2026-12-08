import { z } from 'zod';
import { ChainKind } from '../../../common/enums';

/** Примеры id для схем аналитики (виджеты, история промо). */
export const ANALYTICS_EXAMPLE = {
  skuId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5e40',
  chainId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5e50',
  storeId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c20',
  basketId: '019a8d2e-4c10-7f00-8000-0000000000b1',
  categoryId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5e60',
  operatorId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
  promoTypeId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a91',
  regionId: '0194a1b2-0000-7000-8000-000000000001',
} as const;

export const ChainRefSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id сети.', example: ANALYTICS_EXAMPLE.chainId }),
    name: z.string().meta({ description: 'Сеть или базар.', example: 'Havas' }),
    kind: z.enum(ChainKind).meta({
      description: '`chain` — сеть, `bazaar` — базар.',
      example: ChainKind.Chain,
    }),
  })
  .meta({ id: 'AnalyticsChain', description: 'Сеть конкурента или базар.' });

export type ChainRef = z.infer<typeof ChainRefSchema>;

export const SkuRefSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id SKU.', example: ANALYTICS_EXAMPLE.skuId }),
    code: z.string().meta({
      description: 'Код SAP или ручной код `M-NNNNNN`.',
      example: '101020101-00012',
    }),
    name: z
      .string()
      .meta({ description: 'Название SKU.', example: 'Coca-Cola 1,5 л' }),
  })
  .meta({ id: 'AnalyticsSku', description: 'SKU (кратко).' });

export type SkuRef = z.infer<typeof SkuRefSchema>;

export const NamedRefSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id объекта.',
      example: ANALYTICS_EXAMPLE.storeId,
    }),
    name: z
      .string()
      .meta({ description: 'Название.', example: 'Havas Юнусабад' }),
  })
  .meta({ id: 'AnalyticsNamedRef', description: 'Объект: id и название.' });

export type NamedRef = z.infer<typeof NamedRefSchema>;

/** Сеть из выборки → ответ API. */
export function chainRef(chain: {
  chainId: string;
  chainName: string;
  chainKind: ChainKind;
}): ChainRef {
  return { id: chain.chainId, name: chain.chainName, kind: chain.chainKind };
}
