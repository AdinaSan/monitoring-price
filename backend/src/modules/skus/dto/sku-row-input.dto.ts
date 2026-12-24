import { z } from 'zod';
import { SkuSource } from '../../../common/enums';
import { isPackConsistent, isValidImportedCode } from '../sku-rules';
import { SKU_LIMITS } from '../skus.constants';
import { CATEGORY_LIMITS } from '../../categories/categories.constants';
import {
  PackUnitSchema,
  SkuBrandSchema,
  SkuEanSchema,
  SkuKmNumberSchema,
  SkuNameSchema,
  SkuPackQtySchema,
  SkuSetsInputSchema,
  SkuSpecSchema,
} from './sku-fields.schemas';

const optional = <T extends z.ZodType>(schema: T) =>
  schema.nullish().meta({
    description:
      'Необязательное: `null` и отсутствие значения означают «не передано» — у существующего SKU поле не меняется, у нового остаётся пустым.',
  });

/**
 * Строка пакетной загрузки справочника (xlsx, SAP): простые данные без привязки к HTTP.
 * Единственный вход для `SkuBulkService.validateRows` и `upsertMany`.
 */
export const SkuRowInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .refine(isValidImportedCode, {
        error: `Код SAP: до ${SKU_LIMITS.CODE_MAX_LENGTH} символов (латиница, цифры, . _ / -), не начинается с M-`,
      }),
    source: z.enum([SkuSource.Sap, SkuSource.Xlsx]),
    name: SkuNameSchema,
    category_sap_code: optional(z.string().trim().min(1)),
    /** Категория названием, если кода SAP нет; код SAP, если указан, главнее. */
    category_name: optional(
      z.string().trim().min(1).max(CATEGORY_LIMITS.NAME_MAX_LENGTH),
    ),
    brand: optional(SkuBrandSchema),
    pack_qty: optional(SkuPackQtySchema),
    pack_unit: optional(PackUnitSchema),
    spec: optional(SkuSpecSchema),
    ean: optional(SkuEanSchema),
    km_number: optional(SkuKmNumberSchema),
    /** Наборы целиком: переданный список заменяет текущий. */
    sets: optional(SkuSetsInputSchema),
  })
  .refine(
    (row) => isPackConsistent(row.pack_qty ?? null, row.pack_unit ?? null),
    {
      error: 'pack_qty и pack_unit задаются только вместе',
      path: ['pack_unit'],
    },
  );

/** Строка на входе (до разбора): ячейки могут быть пустыми. */
export type SkuRowInput = z.input<typeof SkuRowInputSchema>;
/** Строка после разбора и нормализации. */
export type ParsedSkuRow = z.output<typeof SkuRowInputSchema>;
