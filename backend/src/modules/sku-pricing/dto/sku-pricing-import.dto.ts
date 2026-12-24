import { z } from 'zod';
import {
  ImportKind,
  ImportRowAction,
  ImportStatus,
} from '../../../common/enums';
import { SalesPeriodSource } from '../../basket-versions/import/basket-import.kind';
import {
  importRowsExample,
  importSessionExample,
} from '../../imports/dto/import-session.examples';
import {
  importRowSchema,
  importSessionSchema,
} from '../../imports/dto/import-session.schemas';
import {
  ImportIssueCode,
  ImportIssueSeverity,
} from '../../imports/issues/import-issue-code.enum';
import { xlsxUploadForm } from '../../imports/upload/xlsx-upload-form';
import { PricingSheet } from '../import/sku-pricing.columns';
import {
  SkuPricingImportDetailsSchema,
  SkuPricingImportResultSchema,
  SkuPricingImportValuesSchema,
} from '../import/sku-pricing.kind';

const PERIOD_PAIR =
  'sales_period_from и sales_period_to задаются только вместе';
const PERIOD_ORDER = 'sales_period_to не раньше sales_period_from';

/** Текстовые поля формы загрузки (multipart вместе с файлом). */
export const SkuPricingImportFormSchema = xlsxUploadForm({
  sales_period_from: z.iso.date().optional().meta({
    description:
      'Начало периода объёма продаж (лист «Продажи»). Не задано — из заголовка колонки («Объём продаж 12.09 - 22.09»), если он там есть.',
    example: '2026-12-12',
  }),
  sales_period_to: z.iso.date().optional().meta({
    description:
      'Конец периода объёма продаж включительно; задаётся вместе с началом, не раньше его.',
    example: '2026-12-22',
  }),
})
  .refine(
    (form) =>
      (form.sales_period_from === undefined) ===
      (form.sales_period_to === undefined),
    { error: PERIOD_PAIR, path: ['sales_period_to'] },
  )
  .refine(
    (form) =>
      form.sales_period_from === undefined ||
      form.sales_period_to === undefined ||
      form.sales_period_from <= form.sales_period_to,
    { error: PERIOD_ORDER, path: ['sales_period_to'] },
  );
export type SkuPricingImportForm = z.infer<typeof SkuPricingImportFormSchema>;

export const SkuPricingImportRowSchema = importRowSchema(
  SkuPricingImportValuesSchema,
  'SkuPricingImportRow',
);

export const SkuPricingImportSessionSchema = importSessionSchema(
  SkuPricingImportRowSchema,
  {
    ...SkuPricingImportDetailsSchema.shape,
    result: SkuPricingImportResultSchema.nullable().meta({
      description: 'Итог применения; `null` — ещё не применена.',
    }),
  },
  'SkuPricingImportSession',
  'Загрузка «Цен и продаж»: сводка по листам и отчёт по строкам. `counts` — по обоим листам; `columns` и `header_row` — первого найденного листа, по каждому листу — `sheets`.',
);
export type SkuPricingImportSession = z.infer<
  typeof SkuPricingImportSessionSchema
>;

const PRICE_SHEET_COLUMNS = [
  { key: 'store_code', letter: 'A', header: 'Код магазина*' },
  { key: 'sap_code', letter: 'B', header: 'Сап код*' },
  { key: 'our_price', letter: 'C', header: 'Розн цена Korzinka*' },
];

export const SKU_PRICING_IMPORT_EXAMPLE = {
  ...importSessionExample(ImportKind.SkuPricing, PRICE_SHEET_COLUMNS),
  file_name: 'Цены и продажи 24.12.2026.xlsx',
  sheet_name: 'Цены',
  sheets: [
    {
      sheet: PricingSheet.Prices,
      sheet_name: 'Цены',
      header_row: 1,
      rows_total: 99,
      rows_with_errors: 1,
      create: 4,
      update: 7,
      unchanged: 87,
      columns: {
        mapped: PRICE_SHEET_COLUMNS,
        ignored: [],
        missing: ['our_regular_price', 'our_promo_until'],
      },
    },
  ],
  sales_period: {
    from: '2026-12-12',
    to: '2026-12-22',
    source: SalesPeriodSource.Form,
    header: 'Объём продаж',
  },
  keeps_purchase: false,
  unknown_store_codes: ['K999'],
  unknown_sku_codes: [],
  result: null,
  rows: importRowsExample(
    {
      sheet: PricingSheet.Prices,
      sheet_row: 88,
      our_store_id: null,
      store_code: 'K999',
      store_name: null,
      sku_id: null,
      sku_code: '101099999-00001',
      sku_name: null,
      price: 4_790,
      regular_price: null,
      promo_until: null,
      sales_volume: null,
      purchase_price: null,
      previous: null,
    },
    [
      {
        severity: ImportIssueSeverity.Error,
        code: ImportIssueCode.OurStoreNotFound,
        column: 'store_code',
        header: 'Код магазина*',
        cell: 'A88',
        params: { code: 'K999' },
      },
    ],
  ),
};

export const SKU_PRICING_APPLIED_EXAMPLE = {
  ...SKU_PRICING_IMPORT_EXAMPLE,
  status: ImportStatus.Applied,
  counts: {
    ...SKU_PRICING_IMPORT_EXAMPLE.counts,
    rows_with_errors: 0,
    errors_total: 0,
    [ImportRowAction.Invalid]: 0,
  },
  unknown_store_codes: [],
  result: {
    prices: { created: 4, updated: 7, unchanged: 88 },
    sales: null,
  },
};
