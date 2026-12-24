import { HttpStatus } from '@nestjs/common';
import { SkuSet, SkuSource } from '../../src/common/enums';
import type { XlsxRow } from '../../src/common/xlsx/xlsx.types';
import { skus } from '../../src/database/schema';
import { SkuPricingImportSessionSchema } from '../../src/modules/sku-pricing/dto/sku-pricing-import.dto';
import { SkuPricingStatusSchema } from '../../src/modules/sku-pricing/dto/sku-pricing-status.dto';
import { SkuStorePricePageSchema } from '../../src/modules/sku-pricing/dto/sku-store-price.dto';
import { LOGINS } from '../fixtures/admin-fixtures';
import { adminClient } from './admin-client';
import { adminHttp } from './admin-http';
import { createDbTestApp, loginAs } from './create-db-test-app';
import { seedLocations } from './locations-setup';
import { uploadFile } from './multipart';
import { xlsxBook } from './xlsx-files';

export const PRICE_HEADER = [
  'Код магазина*',
  'Сап код*',
  'Розн цена Korzinka*',
  'Цена без промо Korzinka',
  'Период действия промо (вкл-но)',
];
export const SALES_HEADER = ['Сап код*', 'Объём продаж*', 'Закупочная цена'];
export const PRICES: XlsxRow[] = [
  PRICE_HEADER,
  ['K097', '800001', 4790, 5490, '31.12.2026'],
  ['K097', '800002', 1200, null, null],
  ['K200', '800001', 4890, null, null],
];
export const SALES: XlsxRow[] = [
  SALES_HEADER,
  ['800001', 70452, 4172.5],
  ['800002', 4499.482, null],
];
export const PERIOD = {
  sales_period_from: '2026-12-01',
  sales_period_to: '2026-12-15',
};

/** Приложение с магазинами K097/K200 и SKU 800001–800003 (800009 — в архиве), вход суперадмина. */
export async function openPricing() {
  const ctx = await createDbTestApp();
  const cookie = await loginAs(ctx.app, LOGINS.superadmin);
  const admin = adminClient(ctx.app, cookie);
  const places = await seedLocations(
    adminHttp(() => ctx),
    cookie,
    ctx.fixtures.regions,
  );
  const created = await ctx.database.db
    .insert(skus)
    .values([
      {
        code: '800001',
        source: SkuSource.Xlsx,
        name: 'Вода 1л',
        sets: [SkuSet.Kvi],
      },
      {
        code: '800002',
        source: SkuSource.Xlsx,
        name: 'Сок 1л',
        sets: [SkuSet.Top],
      },
      {
        code: '800003',
        source: SkuSource.Xlsx,
        name: 'Чай 100г',
        sets: [SkuSet.Kvi],
      },
      {
        code: '800009',
        source: SkuSource.Xlsx,
        name: 'Старый товар',
        archivedAt: new Date(),
      },
    ])
    .returning({ id: skus.id, code: skus.code });
  const skuIds = new Map(created.map((sku) => [sku.code, sku.id]));
  const id = (code: string) => skuIds.get(code) ?? '';
  const upload = async (
    sheets: Record<string, XlsxRow[]>,
    fields: Record<string, string> = {},
  ): Promise<{ body: unknown }> =>
    uploadFile(
      ctx.app,
      cookie,
      '/sku-pricing/imports',
      {
        content: await xlsxBook(
          Object.entries(sheets).map(([name, rows]) => ({
            name,
            rows,
            headerRows: 1,
          })),
        ),
        name: 'pricing.xlsx',
      },
      fields,
    ).expect(HttpStatus.CREATED);
  const session = (body: unknown) => SkuPricingImportSessionSchema.parse(body);
  const apply = async (sessionId: string) =>
    session(
      (
        await admin
          .post(`/sku-pricing/imports/${sessionId}/apply`)
          .expect(HttpStatus.OK)
      ).body,
    );
  const status = async () =>
    SkuPricingStatusSchema.parse(
      (await admin.get('/sku-pricing/status').expect(HttpStatus.OK)).body,
    );
  const pricesOf = async (storeId: string, query = '') =>
    SkuStorePricePageSchema.parse(
      (
        await admin
          .get(`/our-stores/${storeId}/sku-prices?${query}`)
          .expect(HttpStatus.OK)
      ).body,
    ).items;

  return {
    ctx,
    cookie,
    admin,
    places,
    id,
    upload,
    session,
    apply,
    status,
    pricesOf,
  };
}

export type PricingTest = Awaited<ReturnType<typeof openPricing>>;
