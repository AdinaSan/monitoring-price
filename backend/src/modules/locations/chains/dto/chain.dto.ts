import { IdsQuerySchema } from '../../../../common/dto/id-list.dto';
import { z } from 'zod';
import {
  paginatedResponseSchema,
  PaginationQuerySchema,
} from '../../../../common/dto/pagination.dto';
import { ChainKind } from '../../../../common/enums';
import {
  archivedAtSchema,
  EMPTY_PATCH_MESSAGE,
  hasAnyField,
  nameField,
  searchField,
} from '../../shared/location-schemas';
import { RecordStatusQuerySchema } from '../../shared/record-status';

export const CHAIN_KIND_DESCRIPTION =
  'Вид: `chain` — сеть магазинов (Makro, Havas…), `bazaar` — базар: оператор может указать диапазон цен мин–макс, PI базара считается к цене парного нашего магазина.';

export const CHAIN_EXAMPLE = {
  id: '0194a1b2-0000-7000-8000-0000000000d1',
  name: 'Makro',
  kind: ChainKind.Chain,
  prices_differ: false,
  archived_at: null,
  stores_count: 8,
} as const;

export const CHAIN_PAGE_EXAMPLE = {
  items: [CHAIN_EXAMPLE],
  meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
} as const;

export const ChainKindSchema = z
  .enum(ChainKind)
  .meta({ description: CHAIN_KIND_DESCRIPTION, example: ChainKind.Chain });

/** `prices_differ` только у сети: базар сравнивается с парным нашим магазином. */
export const PRICES_DIFFER_BAZAAR_MESSAGE = 'prices_differ is only for a chain';
export const PRICES_DIFFER_FIELD = 'prices_differ';

const PRICES_DIFFER_DESCRIPTION =
  'В филиалах сети разные цены (Q-61, ответ 43): правило «один основной маркет в регионе» не действует, каждый маркет — основной и проверяется отдельно. Только для `kind = chain`; у базара всегда `false`.';

export const ChainSchema = z
  .object({
    id: z.uuid().meta({ description: 'Id сети.', example: CHAIN_EXAMPLE.id }),
    name: z.string().meta({
      description:
        'Название; уникально без учёта регистра среди действующих сетей.',
      example: 'Makro',
    }),
    kind: ChainKindSchema,
    prices_differ: z
      .boolean()
      .meta({ description: PRICES_DIFFER_DESCRIPTION, example: false }),
    archived_at: archivedAtSchema,
    stores_count: z
      .int()
      .min(0)
      .meta({ description: 'Действующих маркетов сети.', example: 8 }),
  })
  .meta({
    id: 'Chain',
    description:
      'Сеть конкурентов или базар. Удалённый конкурент архивируется: из новых заданий пропадает, история цен и PI сохраняется.',
  });
export type Chain = z.infer<typeof ChainSchema>;
export const ChainPageSchema = paginatedResponseSchema(
  ChainSchema,
  'ChainPage',
);

export const ListChainsQuerySchema = PaginationQuerySchema.extend({
  kind: ChainKindSchema.optional(),
  q: searchField('Поиск по названию, подстрока без учёта регистра.', 'mak'),
  status: RecordStatusQuerySchema,
  ids: IdsQuerySchema,
});
export type ListChainsQuery = z.infer<typeof ListChainsQuerySchema>;

/** Поля конкурента без проверки сочетания — основа для создания, изменения и формы с маркетами. */
export const ChainFieldsSchema = z.object({
  name: nameField(
    'Название сети или базара. Дубль — 409 `LOCATION_NAME_TAKEN`.',
    'Makro',
  ),
  kind: ChainKindSchema,
  prices_differ: z
    .boolean()
    .optional()
    .meta({
      description: `${PRICES_DIFFER_DESCRIPTION} \`true\` для базара — 422 \`VALIDATION_FAILED\`. Не передан при создании — \`false\`.`,
      example: false,
    }),
});

/** У базара признака «разные цены» нет. */
export const pricesDifferFitsKind = (value: {
  kind?: ChainKind;
  prices_differ?: boolean;
}): boolean =>
  !(value.kind === ChainKind.Bazaar && value.prices_differ === true);

export const PRICES_DIFFER_RULE = {
  error: PRICES_DIFFER_BAZAAR_MESSAGE,
  path: [PRICES_DIFFER_FIELD],
};

export const CreateChainRequestSchema = ChainFieldsSchema.refine(
  pricesDifferFitsKind,
  PRICES_DIFFER_RULE,
).meta({
  id: 'CreateChainRequest',
  description: 'Новая сеть конкурентов или базар.',
});
export type CreateChainRequest = z.infer<typeof CreateChainRequestSchema>;

export const UpdateChainRequestSchema = ChainFieldsSchema.partial()
  .refine(hasAnyField, { error: EMPTY_PATCH_MESSAGE })
  .refine(pricesDifferFitsKind, PRICES_DIFFER_RULE)
  .meta({
    id: 'UpdateChainRequest',
    description:
      'Изменение сети: только меняемые поля. Смена вида действует с ближайшей волны. Смена `kind` на `bazaar` сбрасывает `prices_differ` в `false`. Смена `prices_differ` пересматривает роли маркетов (см. описание эндпоинта).',
  });
export type UpdateChainRequest = z.infer<typeof UpdateChainRequestSchema>;

export const ChainIdParamSchema = z
  .uuid()
  .meta({ description: 'Id сети.', example: CHAIN_EXAMPLE.id });
