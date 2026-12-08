import { z } from 'zod';
import { PackUnit } from '../../../common/enums';
import { SCAN_EAN_PARAM_MAX_LENGTH, ScanResultKind } from '../scan.constants';

export const SCAN_IDS = {
  taskId: '0194c2a0-5b1e-7d4a-9a0e-3f5b2c8d1e30',
  rowId: '4b3c7a8e-5f0e-4c1b-9a51-2f3b8f0c9d11',
} as const;

export const SCAN_EAN_EXAMPLE = '4780098765437';

export const TaskIdParamSchema = z.uuid().meta({
  description: 'Id задания (маркет в волне).',
  example: SCAN_IDS.taskId,
});

/**
 * Штрихкод из пути — строка без разбора: неверный код отдаёт 422 `ean_invalid` в формате сканера
 * (`details.fields[].path = "ean"`), а не общую ошибку валидации параметра.
 */
export const EanParamSchema = z.string().max(SCAN_EAN_PARAM_MAX_LENGTH).meta({
  description:
    'Штрихкод в канонической форме: только цифры, 8 (EAN-8) или 13 (EAN-13, в т.ч. UPC-A с ведущим нулём) знаков, верная контрольная цифра GS1 (веса 3/1 справа налево). UPC-A (12 цифр) и UPC-E клиент приводит к EAN-13 сам.',
  example: SCAN_EAN_EXAMPLE,
});

export const ScanAnalogSchema = z
  .object({
    brand: z.string().nullable().meta({
      description: 'Бренд аналога; `null` — не указан.',
      example: 'Devzira Gold',
    }),
    description: z.string().nullable().meta({
      description: 'Описание аналога; `null` — не указано.',
      example: null,
    }),
    pack_qty: z.number().positive().nullable().meta({
      description:
        'Фасовка аналога в единицах `pack_unit`, > 0; `null` — не указана.',
      example: 900,
    }),
    pack_unit: z.enum(PackUnit).nullable().meta({
      description:
        'Единица фасовки: `g` (г), `kg` (кг), `ml` (мл), `l` (л), `pcs` (шт); `null` — не указана.',
      example: PackUnit.Gram,
    }),
  })
  .meta({
    id: 'ScanAnalog',
    description:
      'Что известно об аналоге с этим штрихкодом: поля строки-источника привязки, если она сохранена с наличием «Аналог». Цену оператор вводит сам.',
  });
export type ScanAnalog = z.infer<typeof ScanAnalogSchema>;

export const ScanResultSchema = z
  .object({
    result: z.enum(ScanResultKind).meta({
      description:
        'Итог поиска: `in_basket` — штрихкод SKU корзины; `analog` — код ранее привязан как аналог SKU корзины; `not_found` — неизвестен (не 404).',
      example: ScanResultKind.Analog,
    }),
    ean: z.string().meta({
      description: 'Штрихкод в канонической форме (эхо пути).',
      example: SCAN_EAN_EXAMPLE,
    }),
    row_id: z.uuid().nullable().meta({
      description:
        'Строка задания, которую открыть. `null` только при `result = not_found`.',
      example: SCAN_IDS.rowId,
    }),
    analog: ScanAnalogSchema.nullable().meta({
      description:
        'Только при `result = analog`, иначе всегда `null`. Может быть `null` и при `analog`, если о товаре ещё ничего не известно.',
    }),
  })
  .meta({
    id: 'ScanResult',
    description:
      'Результат поиска штрихкода в задании. Закупочная цена и оборот в ответ не попадают.',
  });
export type ScanResult = z.infer<typeof ScanResultSchema>;

export const LinkAnalogRequestSchema = z
  .object({
    row_id: z.uuid().meta({
      description:
        'Строка этого задания, SKU которой штрихкод привязывается как аналог.',
      example: SCAN_IDS.rowId,
    }),
  })
  .meta({
    id: 'LinkAnalogRequest',
    description: 'Привязать штрихкод как аналог SKU выбранной строки.',
  });
export type LinkAnalogRequest = z.infer<typeof LinkAnalogRequestSchema>;

export const LinkAnalogResponseSchema = z
  .object({
    row_id: z.uuid().meta({
      description: 'Строка, к SKU которой привязан штрихкод (эхо запроса).',
      example: SCAN_IDS.rowId,
    }),
  })
  .meta({ id: 'LinkAnalogResponse' });
export type LinkAnalogResponse = z.infer<typeof LinkAnalogResponseSchema>;
