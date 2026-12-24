import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { auditLog } from '../src/database/schema';
import { AccessService } from '../src/modules/access/access.service';
import { Permission } from '../src/modules/access/permission.enum';
import { AuditEntity } from '../src/modules/audit/audit.enums';
import {
  SkuSalesPageSchema,
  SkuSalesSchema,
} from '../src/modules/sku-pricing/dto/sku-sales.dto';
import { SkuStorePriceSchema } from '../src/modules/sku-pricing/dto/sku-store-price.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import { adminClient } from './utils/admin-client';
import { DB_TEST_TIMEOUT_MS, loginAs } from './utils/create-db-test-app';

import {
  openPricing,
  PERIOD,
  type PricingTest,
  PRICES,
  SALES,
} from './utils/pricing-setup';

describe('«Цены и продажи»: prices and sales endpoints (Q-61, e2e, PGlite)', () => {
  let t: PricingTest;

  beforeAll(async () => {
    t = await openPricing();
    await t.apply(
      t.session((await t.upload({ Цены: PRICES, Продажи: SALES }, PERIOD)).body)
        .id,
    );
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await t.ctx.close();
  });

  it('store prices: «без цены», search, manual save and delete with audit', async () => {
    const path = `/our-stores/${t.places.ourTashkent}/sku-prices`;
    expect(
      (await t.pricesOf(t.places.ourTashkent, 'has_price=false&set=kvi')).map(
        (row) => row.sku_code,
      ),
    ).toEqual(['800003']);
    expect(await t.pricesOf(t.places.ourTashkent, 'q=800002')).toHaveLength(1);
    const saved = SkuStorePriceSchema.parse(
      (
        await t.admin
          .put(`${path}/${t.id('800003')}`, { price: 900, regular_price: 1000 })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(saved).toMatchObject({ price: 900, is_promo: true });
    await t.admin
      .put(`${path}/${t.id('800003')}`, { price: 900, regular_price: 1000 })
      .expect(HttpStatus.OK);
    await t.admin
      .put(`${path}/${t.id('800003')}`, { price: 900, regular_price: 800 })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await t.admin
      .put(`${path}/${t.id('800009')}`, { price: 900 })
      .expect(HttpStatus.CONFLICT);
    await t.admin
      .delete(`${path}/${t.id('800003')}`)
      .expect(HttpStatus.NO_CONTENT);
    await t.admin
      .delete(`${path}/${t.id('800003')}`)
      .expect(HttpStatus.NOT_FOUND);
    const entries = await t.ctx.database.db
      .select({ action: auditLog.action, entity: auditLog.entity })
      .from(auditLog)
      .where(eq(auditLog.entityId, t.id('800003')));
    expect(entries.map((entry) => entry.action).sort()).toEqual([
      'create',
      'delete',
    ]);
    expect(entries[0]?.entity).toBe(AuditEntity.SkuStorePrices);
  });

  it('sales: list, manual save keeps an omitted purchase price, delete', async () => {
    const path = `/sku-pricing/sales/${t.id('800001')}`;
    const saved = SkuSalesSchema.parse(
      (await t.admin.put(path, { sales_volume: 7 }).expect(HttpStatus.OK)).body,
    );
    expect(saved).toMatchObject({
      sales_volume: 7,
      purchase_price: 4172.5,
      period_from: null,
    });
    await t.admin
      .put(path, { sales_volume: 7, period_from: '2026-12-01' })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    const missing = SkuSalesPageSchema.parse(
      (await t.admin.get('/sku-pricing/sales?has_sales=false')).body,
    );
    expect(missing.items.map((row) => row.sku_code)).toEqual(['800003']);
    await t.admin
      .delete(`/sku-pricing/sales/${t.id('800002')}`)
      .expect(HttpStatus.NO_CONTENT);
    await t.admin
      .delete(`/sku-pricing/sales/${t.id('800002')}`)
      .expect(HttpStatus.NOT_FOUND);
  });

  it('only the superadmin; sales and purchase price need purchase_price.view', async () => {
    const manager = adminClient(
      t.ctx.app,
      await loginAs(t.ctx.app, LOGINS.manager),
    );
    for (const path of [
      '/sku-pricing/status',
      '/sku-pricing/sales',
      '/sku-pricing/import/template',
      `/our-stores/${t.places.ourTashkent}/sku-prices`,
    ]) {
      await manager.get(path).expect(HttpStatus.FORBIDDEN);
    }
    const report = t.session((await t.upload({ Продажи: SALES }, PERIOD)).body);
    const access = t.ctx.app.get(AccessService);
    const original = access.principalFor.bind(access);
    const spy = jest
      .spyOn(access, 'principalFor')
      .mockImplementation(async (source) => {
        const principal = await original(source);
        const permissions = [...principal.permissions].filter(
          (permission) => permission !== Permission.PurchasePriceView,
        );
        return { ...principal, permissions: new Set(permissions) };
      });
    try {
      const page = SkuSalesPageSchema.parse(
        (await t.admin.get('/sku-pricing/sales')).body,
      );
      expect(page.items[0]).not.toHaveProperty('purchase_price');
      expect(page.items[0]).not.toHaveProperty('sales_volume');
      const hidden = t.session(
        (await t.admin.get(`/sku-pricing/imports/${report.id}`)).body,
      );
      expect(hidden.rows.items[0]?.values).not.toHaveProperty('purchase_price');
      expect(hidden.rows.items[0]?.values.previous).not.toHaveProperty(
        'purchase_price',
      );
    } finally {
      spy.mockRestore();
    }
  });
});
