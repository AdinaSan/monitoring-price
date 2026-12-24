import { z } from 'zod';
import { PackUnit, SkuSet } from '../../../common/enums';
import { isValidEan } from '../sku-rules';
import { sortSkuSets } from '../sku-sets';
import { SKU_LIMITS } from '../skus.constants';

/** Поля SKU, общие для ручного создания, изменения и пакетной загрузки. */

const text = (max: number) => z.string().trim().min(1).max(max);

export const PackUnitSchema = z.enum(PackUnit).meta({
  id: 'PackUnit',
  description:
    'Единица фасовки: `g` — граммы, `kg` — килограммы, `ml` — миллилитры, `l` — литры, `pcs` — штуки.',
  example: PackUnit.Liter,
});

export const SkuNameSchema = text(SKU_LIMITS.NAME_MAX_LENGTH).meta({
  description: `Наименование, до ${SKU_LIMITS.NAME_MAX_LENGTH} символов.`,
  example: 'Молоко 2,5% 1 л',
});

export const SkuBrandSchema = text(SKU_LIMITS.BRAND_MAX_LENGTH).meta({
  description: `Бренд, до ${SKU_LIMITS.BRAND_MAX_LENGTH} символов.`,
  example: 'Nestlé',
});

export const SkuSpecSchema = text(SKU_LIMITS.SPEC_MAX_LENGTH).meta({
  description: `«Что искать»: спецификация от КМ для оператора (фрукты, яйца, крупы без бренда), до ${SKU_LIMITS.SPEC_MAX_LENGTH} символов.`,
  example: 'Сорт Golden, сезонный; не фасованный',
});

export const SkuEanSchema = z
  .string()
  .trim()
  .refine(isValidEan, {
    error: 'EAN: 8 или 13 цифр с верной контрольной цифрой',
    path: [],
  })
  .meta({
    description:
      'Штрихкод EAN-8 или EAN-13 (цифры, контрольная цифра проверяется). Не уникален: один код может быть у нескольких карточек.',
    example: '4780012345011',
  });

export const SkuPackQtySchema = z
  .number()
  .positive()
  .max(SKU_LIMITS.PACK_QTY_MAX)
  .meta({
    description:
      'Количество в упаковке в единицах `pack_unit` (до 3 знаков): 1.5 для 1,5 л, 900 для 900 г; для весового товара — 1 (кг). Больше 0; задаётся только вместе с `pack_unit`.',
    example: 1,
  });

export const SkuKmNumberSchema = z
  .int()
  .min(1)
  .max(SKU_LIMITS.KM_NUMBER_MAX)
  .meta({
    description:
      'Номер категории (колонка «КМ» в Excel): в выгрузке отдела один номер — одна категория.',
    example: 3,
  });

export const SkuSetSchema = z.enum(SkuSet).meta({
  id: 'SkuSet',
  description:
    'Набор SKU — метка, по которой собирается состав регулярных корзин (Q-61): `kvi` — KVI, `skvi` — SKVI, `top` — TOP, `first_price` — First Price. Не путать с источником карточки `source`.',
  example: SkuSet.Kvi,
});

/** Наборы на входе: повторы убираются, порядок — как в enum. */
export const SkuSetsInputSchema = z
  .array(SkuSetSchema)
  .max(SKU_LIMITS.SETS_INPUT_MAX)
  .transform(sortSkuSets)
  .meta({
    description:
      'Наборы, в которые входит SKU: `kvi`, `skvi`, `top`, `first_price`; можно несколько. Список заменяется целиком, пустой — ни в одном наборе. Повторы убираются.',
    example: [SkuSet.Kvi, SkuSet.FirstPrice],
  });
