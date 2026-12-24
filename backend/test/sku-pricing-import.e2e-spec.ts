import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { skuSales, skuStorePrices } from '../src/database/schema';
import { SkuSalesSchema } from '../src/modules/sku-pricing/dto/sku-sales.dto';
import { errorOf } from './utils/admin-http';
import { DB_TEST_TIMEOUT_MS } from './utils/create-db-test-app';
import { uploadFile } from './utils/multipart';
import { binaryBody, fileOf, readXlsx } from './utils/xlsx-files';

import {
  openPricing,
  PERIOD,
  PRICE_HEADER,
  type PricingTest,
  PRICES,
  SALES,
  SALES_HEADER,
} from './utils/pricing-setup';

describe('«Цены и продажи»: import (Q-61, e2e, PGlite)', () => {
  let t: PricingTest;

  beforeAll(async () => {
    t = await openPricing();
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await t.ctx.close();
  });

  it('empty directory: the status has no dates', async () => {
    expect(await t.status()).toEqual({
      prices_updated_at: null,
      prices_count: 0,
      sales_updated_at: null,
      sales_count: 0,
      skus_with_set_count: 3,
      without_price_count: 3,
      without_sales_count: 3,
    });
  });

  it('the template has both sheets with required marks and is not data itself', async () => {
    const file = fileOf(
      (
        await t.admin
          .get('/sku-pricing/import/template')
          .buffer(true)
          .parse(binaryBody)
          .expect(HttpStatus.OK)
      ).body,
    );
    const sheets = await readXlsx(file);
    expect(sheets.map((sheet) => sheet.name)).toEqual([
      'Цены',
      'Продажи',
      'Пример. Цены',
      'Пример. Продажи',
      'Наши магазины',
      'Инструкция',
    ]);
    expect(sheets[0]?.rows[0]).toEqual(PRICE_HEADER);
    expect(sheets[1]?.rows[0]).toEqual(SALES_HEADER);
    const empty = await uploadFile(
      t.ctx.app,
      t.cookie,
      '/sku-pricing/imports',
      {
        content: file,
        name: 'template.xlsx',
      },
    );
    expect(empty.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(empty.body)).toMatchObject({
      code: ErrorCode.IMPORT_FILE_INVALID,
      details: { reason: 'no_data_rows' },
    });
  });

  it('unknown and archived codes are cell errors, listed; nothing is written', async () => {
    const report = t.session(
      (
        await t.upload({
          Цены: [
            PRICE_HEADER,
            ['K999', '800001', 100, null, null],
            ['K097', '555', 100, null, null],
            ['K097', '800009', 100, null, null],
          ],
          Продажи: [SALES_HEADER, ['777', 5, 1]],
        })
      ).body,
    );
    expect(report).toMatchObject({
      can_apply: false,
      unknown_store_codes: ['K999'],
      unknown_sku_codes: ['555', '777'],
    });
    expect(
      report.rows.items.map((row) => [
        row.values.sheet,
        row.row_number,
        row.issues[0]?.code,
        row.issues[0]?.cell,
      ]),
    ).toEqual([
      ['prices', 2, 'our_store_not_found', 'A2'],
      ['prices', 3, 'sku_not_found', 'B3'],
      ['prices', 4, 'sku_archived', 'B4'],
      ['sales', 2, 'sku_not_found', 'A2'],
    ]);
    const refused = await t.admin.post(
      `/sku-pricing/imports/${report.id}/apply`,
    );
    expect(refused.status).toBe(HttpStatus.CONFLICT);
    expect(errorOf(refused.body).code).toBe(ErrorCode.IMPORT_HAS_ERRORS);
    expect(await t.ctx.database.db.select().from(skuStorePrices)).toHaveLength(
      0,
    );
  });

  it('applies both sheets; the same file again changes nothing', async () => {
    const first = t.session(
      (await t.upload({ Цены: PRICES, Продажи: SALES }, PERIOD)).body,
    );
    expect(first.can_apply).toBe(true);
    expect(first.sheets.map((sheet) => [sheet.sheet, sheet.create])).toEqual([
      ['prices', 3],
      ['sales', 2],
    ]);
    expect(first.sales_period).toMatchObject({
      from: PERIOD.sales_period_from,
      to: PERIOD.sales_period_to,
      source: 'form',
    });
    expect((await t.apply(first.id)).result).toEqual({
      prices: { created: 3, updated: 0, unchanged: 0 },
      sales: { created: 2, updated: 0, unchanged: 0 },
    });
    expect((await t.apply(first.id)).status).toBe('applied');
    const before = await t.status();
    expect(before).toMatchObject({
      prices_count: 3,
      sales_count: 2,
      without_price_count: 1,
      without_sales_count: 1,
    });

    const again = t.session(
      (await t.upload({ Цены: PRICES, Продажи: SALES }, PERIOD)).body,
    );
    expect(again.counts).toMatchObject({ create: 0, update: 0, unchanged: 5 });
    expect((await t.apply(again.id)).result).toEqual({
      prices: { created: 0, updated: 0, unchanged: 3 },
      sales: { created: 0, updated: 0, unchanged: 2 },
    });
    expect(await t.status()).toEqual(before);
  });

  it('one sheet: changes only its rows, absent rows and sales stay', async () => {
    const report = t.session(
      (await t.upload({ Цены: [PRICE_HEADER, ['k097', '800002', 1300]] })).body,
    );
    expect(report.sales_period).toBeNull();
    expect((await t.apply(report.id)).result).toEqual({
      prices: { created: 0, updated: 1, unchanged: 0 },
      sales: null,
    });
    expect(
      (await t.pricesOf(t.places.ourTashkent)).map((row) => [
        row.sku_code,
        row.price,
      ]),
    ).toEqual([
      ['800001', 4790],
      ['800002', 1300],
    ]);
    expect(await t.ctx.database.db.select().from(skuSales)).toHaveLength(2);
  });

  it('sales without the purchase column keep the purchase price', async () => {
    const report = t.session(
      (
        await t.upload({
          Продажи: [
            ['Сап код', 'Объём продаж 12.09 - 22.09'],
            ['800001', 100],
          ],
        })
      ).body,
    );
    expect(report.keeps_purchase).toBe(true);
    expect(report.sales_period?.source).toBe('file_header');
    await t.apply(report.id);
    const sales = SkuSalesSchema.parse(
      (await t.admin.get(`/sku-pricing/sales/${t.id('800001')}`)).body,
    );
    expect(sales).toMatchObject({ sales_volume: 100, purchase_price: 4172.5 });
    expect(sales.period_from).toMatch(/-09-12$/);
  });

  it('a store archived after the check makes the file outdated', async () => {
    const report = t.session(
      (await t.upload({ Цены: [PRICE_HEADER, ['K200', '800002', 10]] })).body,
    );
    await t.admin
      .post(`/our-stores/${t.places.ourSamarkand}/archive`)
      .expect(HttpStatus.OK);
    const refused = await t.admin.post(
      `/sku-pricing/imports/${report.id}/apply`,
    );
    expect(errorOf(refused.body)).toMatchObject({
      code: ErrorCode.IMPORT_OUTDATED,
      details: { reason: 'store_archived' },
    });
    const archived = t.session(
      (await t.upload({ Цены: [PRICE_HEADER, ['K200', '800002', 10]] })).body,
    );
    expect(archived.rows.items[0]?.issues[0]?.code).toBe('our_store_archived');
    await t.admin
      .put(
        `/our-stores/${t.places.ourSamarkand}/sku-prices/${t.id('800002')}`,
        {
          price: 5,
        },
      )
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await t.admin
      .post(`/our-stores/${t.places.ourSamarkand}/restore`)
      .expect(HttpStatus.OK);
  });
});
