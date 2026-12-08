import { z } from 'zod';
import {
  ANALYTICS_EXAMPLE,
  ChainRefSchema,
  chainRef,
  NamedRefSchema,
} from '../../analytics/dto/analytics-refs.dto';
import { toWeekRefDto, WeekRefSchema } from '../../analytics/dto/period.dto';
import type { PromoEpisode } from '../domain/promo-episodes';
import type { PromoMechanic } from '../domain/promo-observation';

export const PromoMechanicSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id типа промо.',
      example: ANALYTICS_EXAMPLE.promoTypeId,
    }),
    code: z.string().meta({
      description:
        'Код типа: `one_plus_one`, `two_plus_one`, `card_price`, `discount_percent`, `other` или свой.',
      example: 'discount_percent',
    }),
    name_ru: z
      .string()
      .meta({ description: 'Название на русском.', example: 'Скидка %' }),
    name_uz: z
      .string()
      .meta({ description: 'Название на узбекском.', example: 'Chegirma %' }),
    name_en: z
      .string()
      .meta({ description: 'Название на английском.', example: 'Discount %' }),
  })
  .meta({
    id: 'PromoMechanic',
    description: 'Механика акции — тип из «Параметры → Типы промо».',
  });

const price = (description: string, example: number | null) =>
  z.number().min(0).nullable().meta({ description, example });

export const PromoEpisodeSchema = z
  .object({
    chain: ChainRefSchema,
    store: NamedRefSchema.meta({ description: 'Маркет конкурента.' }),
    region_id: z.uuid().meta({
      description: 'Регион маркета.',
      example: ANALYTICS_EXAMPLE.regionId,
    }),
    mechanic: PromoMechanicSchema.nullable().meta({
      description:
        'Механика; `null` — акция определена по цене (на полке ниже регулярной) без выбранного типа.',
    }),
    note: z.string().nullable().meta({
      description:
        'Описание механики для типа «Другое» (подарок, скидка от суммы чека).',
      example: null,
    }),
    first_week: WeekRefSchema.meta({
      description: 'Первая волна, где увидели акцию.',
    }),
    last_week: WeekRefSchema.meta({
      description: 'Последняя волна, где увидели акцию.',
    }),
    waves_count: z.int().min(1).meta({
      description: 'Сколько волн подряд в этом маркете видели акцию.',
      example: 2,
    }),
    promo_until: z.iso.date().nullable().meta({
      description:
        '«Акция до» с ценника (самая поздняя в эпизоде), `YYYY-MM-DD`; `null` — на ценнике не было. Конец периода в интерфейсе: эта дата, иначе старт `last_week`.',
      example: '2026-12-22',
    }),
    ongoing: z.boolean().meta({
      description:
        '`true` — «идёт»: акция видна в последнем наблюдении маркета и дата «Акция до» не прошла.',
      example: false,
    }),
    promo_price: price(
      'Акционная цена, сум (до 2 знаков): для 1+1 и 2+1 — за 1 шт, для цены по карте — по карте. По последней волне эпизода; `null` — цены на полке нет.',
      12_690,
    ),
    regular_price: price(
      'Регулярная цена, сум: с ценника; для N+M и цены по карте без регулярной — цена на полке; `null` — неизвестна.',
      14_900,
    ),
    discount_percent: z.number().min(0).max(100).nullable().meta({
      description:
        'Скидка от регулярной цены, % (до 0,1): введённая оператором или (1 − акционная / регулярная) × 100; `null` — регулярная неизвестна.',
      example: 14.8,
    }),
  })
  .meta({
    id: 'PromoEpisode',
    description:
      'Эпизод акции конкурента: SKU по акции в одном маркете несколько волн подряд с одной механикой. Смена механики — новый эпизод; волна без акции его завершает; волна, где маркет не собрали или товара не было, не прерывает.',
  });

export type PromoEpisodeDto = z.infer<typeof PromoEpisodeSchema>;

function mechanicDto(
  mechanic: PromoMechanic | null,
): PromoEpisodeDto['mechanic'] {
  if (mechanic === null) return null;
  return {
    id: mechanic.id,
    code: mechanic.code,
    name_ru: mechanic.nameRu,
    name_uz: mechanic.nameUz,
    name_en: mechanic.nameEn,
  };
}

export function toPromoEpisodeDto(episode: PromoEpisode): PromoEpisodeDto {
  return {
    chain: chainRef(episode.chain),
    store: episode.store,
    region_id: episode.regionId,
    mechanic: mechanicDto(episode.mechanic),
    note: episode.note,
    first_week: toWeekRefDto(episode.first),
    last_week: toWeekRefDto(episode.last),
    waves_count: episode.wavesCount,
    promo_until: episode.promoUntil,
    ongoing: episode.ongoing,
    promo_price: episode.promoPrice,
    regular_price: episode.regularPrice,
    discount_percent: episode.discountPercent,
  };
}
