import { z } from 'zod';
import {
  CHAIN_EXAMPLE,
  ChainFieldsSchema,
  PRICES_DIFFER_RULE,
  pricesDifferFitsKind,
} from '../../chains/dto/chain.dto';
import {
  CreateStoreRequestSchema,
  STORE_EXAMPLE,
} from '../../stores/dto/store.dto';

/** Маркетов за один запрос; больше — загрузкой xlsx. */
export const COMPETITOR_STORES_PER_REQUEST = 50;

const DUPLICATE_STORE_MESSAGE = 'The same store is listed twice';

export const CompetitorStoreInputSchema = CreateStoreRequestSchema.omit({
  chain_id: true,
}).meta({
  id: 'CompetitorStoreInput',
  description:
    'Маркет конкурента в форме: город, название, адрес и для базара — наш магазин для сравнения (того же региона).',
});
export type CompetitorStoreInput = z.infer<typeof CompetitorStoreInputSchema>;

/** Один и тот же маркет (город и название без учёта регистра) дважды — ошибка поля `stores.N.name`. */
function rejectDuplicates(
  stores: readonly CompetitorStoreInput[],
  context: z.RefinementCtx,
): void {
  const seen = new Set<string>();
  for (const [index, store] of stores.entries()) {
    const key = `${store.city_id}:${store.name.toLowerCase()}`;
    if (seen.has(key)) {
      context.addIssue({
        code: 'custom',
        message: DUPLICATE_STORE_MESSAGE,
        path: [index, 'name'],
      });
    }
    seen.add(key);
  }
}

const storesField = z
  .array(CompetitorStoreInputSchema)
  .min(1)
  .max(COMPETITOR_STORES_PER_REQUEST)
  .superRefine(rejectDuplicates)
  .meta({
    description: `Маркеты, от 1 до ${COMPETITOR_STORES_PER_REQUEST}. Создаются по порядку: первый в регионе — основной, следующие — запасные; у сети с \`prices_differ\` все основные.`,
    example: [
      {
        city_id: STORE_EXAMPLE.city_id,
        name: STORE_EXAMPLE.name,
        address: STORE_EXAMPLE.address,
      },
    ],
  });

export const CreateCompetitorRequestSchema = ChainFieldsSchema.extend({
  stores: storesField,
})
  .refine(pricesDifferFitsKind, PRICES_DIFFER_RULE)
  .meta({
    id: 'CreateCompetitorRequest',
    description: 'Новый конкурент сразу с маркетами.',
    example: {
      name: CHAIN_EXAMPLE.name,
      kind: CHAIN_EXAMPLE.kind,
      prices_differ: false,
      stores: [
        {
          city_id: STORE_EXAMPLE.city_id,
          name: STORE_EXAMPLE.name,
          address: STORE_EXAMPLE.address,
        },
      ],
    },
  });
export type CreateCompetitorRequest = z.infer<
  typeof CreateCompetitorRequestSchema
>;

export const AddCompetitorStoresRequestSchema = z
  .object({ stores: storesField })
  .meta({
    id: 'AddCompetitorStoresRequest',
    description: 'Новые маркеты существующего конкурента.',
  });
export type AddCompetitorStoresRequest = z.infer<
  typeof AddCompetitorStoresRequestSchema
>;
