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

export const ChainSchema = z
  .object({
    id: z.uuid().meta({ description: 'Id сети.', example: CHAIN_EXAMPLE.id }),
    name: z.string().meta({
      description:
        'Название; уникально без учёта регистра среди действующих сетей.',
      example: 'Makro',
    }),
    kind: ChainKindSchema,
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

export const CreateChainRequestSchema = z
  .object({
    name: nameField(
      'Название сети или базара. Дубль — 409 `LOCATION_NAME_TAKEN`.',
      'Makro',
    ),
    kind: ChainKindSchema,
  })
  .meta({
    id: 'CreateChainRequest',
    description: 'Новая сеть конкурентов или базар.',
  });
export type CreateChainRequest = z.infer<typeof CreateChainRequestSchema>;

export const UpdateChainRequestSchema = CreateChainRequestSchema.partial()
  .refine(hasAnyField, { error: EMPTY_PATCH_MESSAGE })
  .meta({
    id: 'UpdateChainRequest',
    description:
      'Изменение сети: только меняемые поля. Смена вида действует с ближайшей волны.',
  });
export type UpdateChainRequest = z.infer<typeof UpdateChainRequestSchema>;

export const ChainIdParamSchema = z
  .uuid()
  .meta({ description: 'Id сети.', example: CHAIN_EXAMPLE.id });
