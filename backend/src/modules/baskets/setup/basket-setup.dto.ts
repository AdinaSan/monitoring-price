import { z } from 'zod';
import { BasketKind } from '../../../common/enums';
import { BasketCompositionRequestSchema } from '../../basket-composition/dto/composition.dto';
import { BASKET_LIMITS } from '../baskets.constants';
import { BasketKindSchema } from '../dto/basket.dto';
import { PutBasketScheduleRequestSchema } from '../dto/basket-schedule-request.dto';
import { BasketOperatorIdsSchema } from '../dto/basket-requests.dto';
import {
  BASKET_EXAMPLE,
  BASKET_OPERATOR_EXAMPLE,
} from '../dto/baskets.examples';

const REGION_ID_EXAMPLE = '0194a1b2-0000-7000-8000-000000000002';
const OUR_STORE_ID_EXAMPLE = '0194a1b2-0000-7000-8000-0000000000e1';
/** Сетей и регионов в одном запросе. */
const PLACES_MAX = 200;
const REGIONS_MAX = 50;

/** Коды ошибок полей (`details.fields[].message`, ответ 422). */
export enum BasketSetupFieldError {
  /** Разовая корзина собирается один раз: повтор должен быть `once`. */
  OnceRequired = 'once_required',
}

const uniqueIds = (max: number) =>
  z
    .array(z.uuid())
    .max(max)
    .transform((ids) => [...new Set(ids)]);

export const SetupBasketRequestSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(BASKET_LIMITS.NAME_MAX_LENGTH)
      .meta({
        description: `Название, до ${BASKET_LIMITS.NAME_MAX_LENGTH} символов. Код корзины получается из названия сам (латиница, при совпадении — с номером).`,
        example: 'KVI',
      }),
    description: z
      .string()
      .trim()
      .max(BASKET_LIMITS.DESCRIPTION_MAX_LENGTH)
      .optional()
      .meta({ description: 'Описание.', example: 'Ключевые товары' }),
    owner_id: z.uuid().optional().meta({
      description:
        'Ответственный — действующий сотрудник офиса; иначе 404 `NOT_FOUND` (`details.field = owner_id`).',
      example: BASKET_EXAMPLE.owner.id,
    }),
    kind: BasketKindSchema.default(BasketKind.Regular),
    composition: BasketCompositionRequestSchema.meta({
      description:
        'Шаг «Что»: набор справочника, свой список или файл. Для набора и списка версия корзины собирается сразу; для файла корзина создаётся без состава — файл загружается следом (`POST /admin/baskets/{id}/versions/import`), до этого сборы не начинаются.',
    }),
    places: z
      .array(
        z.object({
          chain_id: z.uuid().meta({
            description: 'Сеть-конкурент (действующая).',
            example: BASKET_EXAMPLE.chainId,
          }),
          region_ids: uniqueIds(REGIONS_MAX).meta({
            description:
              'Регионы, где сравниваемся с этой сетью: привязываются все действующие маркеты сети в регионе — основной и запасные.',
            example: [REGION_ID_EXAMPLE],
          }),
        }),
      )
      .max(PLACES_MAX)
      .default([])
      .meta({
        description:
          'Шаг «Где», сети по регионам. Сеть становится конкурентом корзины.',
      }),
    store_ids: uniqueIds(BASKET_LIMITS.STORE_IDS_MAX)
      .default([])
      .meta({
        description: `Шаг «Где», отдельные маркеты: базары и филиалы сетей с разными ценами (до ${BASKET_LIMITS.STORE_IDS_MAX}). Их сети и базары становятся конкурентами корзины. Неизвестный или архивный id — 404 \`NOT_FOUND\` (\`details.field = store_ids\`).`,
        example: [BASKET_EXAMPLE.storeId],
      }),
    region_stores: z
      .array(
        z.object({
          region_id: z
            .uuid()
            .meta({ description: 'Регион.', example: REGION_ID_EXAMPLE }),
          our_store_id: z.uuid().meta({
            description: 'Наш магазин этого региона (действующий).',
            example: OUR_STORE_ID_EXAMPLE,
          }),
        }),
      )
      .max(REGIONS_MAX)
      .default([])
      .meta({
        description:
          'Опорные магазины Korzinka по регионам: с их ценами сравниваются маркеты региона без парного магазина. Магазин из другого региона — 422 `STORE_PAIR_REGION_MISMATCH`.',
      }),
    operator_ids: BasketOperatorIdsSchema.default([]).meta({
      description:
        'Шаг «Кто»: операторы корзины. Маркеты без закреплённого оператора делятся между ними внутри их регионов.',
      example: [BASKET_OPERATOR_EXAMPLE.id],
    }),
    schedule: PutBasketScheduleRequestSchema.optional().meta({
      description:
        'Шаг «Когда»: даты первого сбора и повтор. `is_active = false` — сохранить черновик: сборы не начнутся, пока расписание не включат. Не передано — сроки задаются позже.',
    }),
  })
  .meta({
    id: 'SetupBasketRequest',
    description:
      'Корзина целиком из мастера «Что, где, кто, когда». Всё сохраняется вместе: ошибка в любой части — ничего не создаётся.',
  });

export type SetupBasketRequest = z.infer<typeof SetupBasketRequestSchema>;
