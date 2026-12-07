import { z } from 'zod';
import { MetricFormat, MetricLevel } from '../../../common/enums';
import { FORMULA_MAX_LENGTH, FormulaField } from '../formula';

/** Код метрики: строчные латинские буквы, цифры и `_`, с буквы. */
export const METRIC_CODE_PATTERN = /^[a-z][a-z0-9_]{1,48}$/;
export const METRIC_NAME_MAX_LENGTH = 100;
export const METRIC_DECIMALS_MAX = 6;

const name = z.string().trim().min(1).max(METRIC_NAME_MAX_LENGTH);

export const MetricNameSchema = z
  .object({
    ru: name.meta({ description: 'Русский.', example: 'Прайс-индекс (PI)' }),
    uz: name.meta({
      description: 'Узбекский (латиница).',
      example: 'Narx indeksi (PI)',
    }),
    en: name.meta({ description: 'Английский.', example: 'Price index (PI)' }),
  })
  .meta({ id: 'MetricName', description: 'Название метрики на 3 языках.' });

const FormulaSchema = z
  .string()
  .trim()
  .min(1)
  .max(FORMULA_MAX_LENGTH)
  .meta({
    description: [
      `Формула в стиле Excel по полям строки «SKU × конкурент», до ${String(FORMULA_MAX_LENGTH)} символов.`,
      'Агрегаты `SUM`, `AVERAGE`, `MEDIAN`, `MIN`, `MAX` — `(значение[, условие])`, `COUNT([условие])`; скалярные `IF`, `ROUND`, `ABS`, `AND`, `OR`, `NOT`, `NA`; операторы `+ - * /`, сравнения `= <> < <= > >=`; разделитель аргументов `,` или `;`.',
      'Поля — только внутри агрегата; строка с пустым числовым полем, которое читает агрегат, в него не входит. Список полей и функций — `GET /admin/metrics/catalog`.',
    ].join(' '),
    example:
      'SUM(our_price * sales_qty, found) / SUM(competitor_price * sales_qty, found)',
  });

const FormatSchema = z.enum(MetricFormat).meta({
  description:
    'Формат показа: `number` — число; `percent` — доля (0,25 показывается как 25 %); `sum` — сумы.',
  example: MetricFormat.Number,
});
const DecimalsSchema = z.int().min(0).max(METRIC_DECIMALS_MAX).meta({
  description: 'Знаков после запятой при показе (PI — 2, ТЗ Q-41).',
  example: 2,
});
const LevelSchema = z.enum(MetricLevel).meta({
  description:
    'По каким строкам считается: `sku` — по конкурентам одного SKU; `competitor` — по SKU одного конкурента; `basket`, `category`, `km`, `region`, `wave` — по всем строкам разреза.',
  example: MetricLevel.Competitor,
});

export const MetricSchema = z
  .object({
    code: z
      .string()
      .meta({ description: 'Код метрики, неизменяемый.', example: 'pi' }),
    name: MetricNameSchema,
    formula: FormulaSchema,
    format: FormatSchema,
    decimals: DecimalsSchema,
    level: LevelSchema,
    is_standard: z.boolean().meta({
      description:
        'Стандартная метрика из ТЗ: её можно изменить и сбросить, но не удалить.',
      example: true,
    }),
    is_customized: z.boolean().meta({
      description:
        'Стандартная метрика изменена офисом (не по умолчанию). У своих метрик — false.',
      example: false,
    }),
    default_formula: z.string().nullable().meta({
      description:
        'Формула по умолчанию у стандартной метрики; null — своя метрика.',
      example:
        'SUM(our_price * sales_qty, found) / SUM(competitor_price * sales_qty, found)',
    }),
    fields: z.array(z.enum(FormulaField)).meta({
      description: 'Поля строки, которые читает формула.',
      example: [
        FormulaField.OurPrice,
        FormulaField.SalesQty,
        FormulaField.Found,
      ],
    }),
    version: z.int().min(1).meta({
      description:
        'Версия формулы: растёт при каждой её смене; посчитанный PI хранит версию (BE-5.18).',
      example: 1,
    }),
    updated_at: z.iso.datetime({ offset: true }).nullable().meta({
      description: 'Когда офис последний раз менял метрику; null — не менял.',
      example: null,
    }),
  })
  .meta({
    id: 'Metric',
    description: 'Метрика дашбордов, индексов и выгрузки.',
  });

export type Metric = z.infer<typeof MetricSchema>;

export const MetricListSchema = z
  .object({
    items: z
      .array(MetricSchema)
      .meta({ description: 'Стандартные, затем свои метрики.' }),
  })
  .meta({ id: 'MetricList' });

export const CreateMetricSchema = z
  .object({
    code: z.string().regex(METRIC_CODE_PATTERN).meta({
      description:
        'Код: строчные латинские буквы, цифры и `_`, с буквы, 2–49 символов. Уникален, включая удалённые.',
      example: 'pi_promo',
    }),
    name: MetricNameSchema,
    formula: FormulaSchema,
    format: FormatSchema,
    decimals: DecimalsSchema,
    level: LevelSchema,
  })
  .meta({ id: 'CreateMetricRequest' });

export type CreateMetric = z.infer<typeof CreateMetricSchema>;

export const UpdateMetricSchema = z
  .object({
    name: MetricNameSchema.optional(),
    formula: FormulaSchema.optional(),
    format: FormatSchema.optional(),
    decimals: DecimalsSchema.optional(),
    level: LevelSchema.optional().meta({
      description:
        'Уровень — только у своей метрики; у стандартной 422 `VALIDATION_FAILED` (`standard_level_fixed`).',
    }),
  })
  .meta({
    id: 'UpdateMetricRequest',
    description: 'Передаются только меняемые поля.',
  });

export type UpdateMetric = z.infer<typeof UpdateMetricSchema>;

export const MetricCodeParamsSchema = z.object({
  code: z
    .string()
    .regex(METRIC_CODE_PATTERN)
    .meta({ description: 'Код метрики.', example: 'pi' }),
});
