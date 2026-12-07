import { HttpStatus } from '@nestjs/common';
import {
  BasketVersionStatus,
  ImportRowAction,
  ImportStatus,
} from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { AccessService } from '../src/modules/access/access.service';
import { Permission } from '../src/modules/access/permission.enum';
import {
  BasketVersionDetailSchema,
  BasketVersionPageSchema,
} from '../src/modules/basket-versions/dto/basket-version.dto';
import { BasketVersionComparisonSchema } from '../src/modules/basket-versions/dto/version-comparison.dto';
import { WaveDetailSchema } from '../src/modules/waves/dto/wave.dto';
import { errorOf } from './utils/admin-http';
import {
  basketSession,
  importPath,
  KVI_FILE_NAME,
  KVI_VALID_FROM,
  type KviImportContext,
  setupKviImport,
  uploadKvi,
} from './utils/basket-import-setup';
import { count, eq } from 'drizzle-orm';
import { FixtureSet } from '../src/database/seeds/dev/dev-seed.constants';
import { basketItems, ourStorePrices } from '../src/database/schema';
import { BasketPageSchema } from '../src/modules/baskets/dto/basket.dto';
import {
  firstPriceOnlyRow,
  fixtureFileRows,
  kviFileRows,
  updSheet,
} from './utils/basket-xlsx';
import { uploadFile } from './utils/multipart';
import { xlsxOf } from './utils/xlsx-files';

const SEED_TIMEOUT_MS = 180_000;

describe('KVI basket version apply, history and comparison (BE-2.05, e2e, dev seed)', () => {
  let kvi: KviImportContext;
  const versionsPage = async () =>
    BasketVersionPageSchema.parse(
      (await kvi.admin.get(`/baskets/${kvi.basketId}/versions`)).body,
    );

  beforeAll(async () => {
    kvi = await setupKviImport();
  }, SEED_TIMEOUT_MS);

  afterAll(async () => {
    await kvi.ctx.close();
  });

  it('applies a file: new active version, previous superseded, the current wave keeps its version', async () => {
    const rows = kviFileRows();
    const [first] = rows;
    if (first === undefined || typeof first.price !== 'number') {
      throw new Error('fixture is empty');
    }
    const changed = [
      { ...first, price: first.price * 2 },
      ...rows.slice(1, -1),
      firstPriceOnlyRow(),
    ];
    const checked = basketSession(
      (
        await uploadKvi(kvi, changed, {
          valid_from: KVI_VALID_FROM,
          sales_period_from: '2026-11-24',
          sales_period_to: '2026-12-03',
        })
      ).body,
    );
    expect(checked.comparison.summary).toMatchObject({
      added: 1,
      removed: 1,
      changed: 1,
    });
    expect(checked.sales_period).toMatchObject({
      from: '2026-11-24',
      source: 'form',
    });
    expect(checked.rows.items[0]).toMatchObject({
      action: ImportRowAction.Update,
      issues: [
        {
          code: 'price_change_over_threshold',
          params: { change_percent: 100, threshold_percent: 30 },
        },
      ],
    });

    const apply = () =>
      kvi.admin
        .post(importPath(kvi, checked.id, '/apply'))
        .expect(HttpStatus.OK);
    const applied = basketSession((await apply()).body);
    expect(applied).toMatchObject({
      status: ImportStatus.Applied,
      result: {
        version: { version: 3, status: 'active' },
        superseded_version: { version: 2 },
        items_count: rows.length,
      },
    });
    expect(basketSession((await apply()).body).result).toEqual(applied.result);

    const versions = await versionsPage();
    expect(versions.items.map((item) => [item.version, item.status])).toEqual([
      [3, BasketVersionStatus.Active],
      [2, BasketVersionStatus.Superseded],
      [1, BasketVersionStatus.Superseded],
    ]);
    expect(versions.items[0]).toMatchObject({
      source_file_name: KVI_FILE_NAME,
      sales_period_from: '2026-11-24',
      import_id: checked.id,
      items_count: rows.length,
    });
    const wave = WaveDetailSchema.parse(
      (await kvi.admin.get(`/waves/${kvi.waveId}`)).body,
    );
    expect(wave.basket_version.version).toBe(2);

    const [v3, v2] = versions.items;
    const comparison = BasketVersionComparisonSchema.parse(
      (
        await kvi.admin.get(
          `/baskets/${kvi.basketId}/versions/${v2?.id ?? ''}/compare/${v3?.id ?? ''}`,
        )
      ).body,
    );
    expect(comparison.summary).toMatchObject({
      added: 1,
      removed: 1,
      changed: 1,
    });
    expect(comparison.changed[0]?.changes.our_price).toEqual({
      before: first.price,
      after: first.price * 2,
      delta: first.price,
      delta_percent: 100,
    });
    const discard = await kvi.admin.delete(importPath(kvi, checked.id));
    expect(errorOf(discard.body).code).toBe(ErrorCode.IMPORT_ALREADY_APPLIED);
  });

  it('a stale check cannot be applied after another version was activated', async () => {
    const stale = basketSession((await uploadKvi(kvi, kviFileRows())).body);
    const fresh = basketSession((await uploadKvi(kvi, kviFileRows())).body);
    await kvi.admin
      .post(importPath(kvi, fresh.id, '/apply'))
      .expect(HttpStatus.OK);
    const outdated = await kvi.admin.post(importPath(kvi, stale.id, '/apply'));
    expect(errorOf(outdated.body)).toMatchObject({
      code: ErrorCode.IMPORT_OUTDATED,
      details: { reason: 'active_version_changed' },
    });
  });

  it('hides sales volume and purchase price without purchase_price.view', async () => {
    const latest = (await versionsPage()).items[0]?.id ?? '';
    const path = `/baskets/${kvi.basketId}/versions/${latest}`;
    const withRight = BasketVersionDetailSchema.parse(
      (await kvi.admin.get(path)).body,
    );
    expect(withRight.items[0]).toHaveProperty('sales_volume');
    expect(withRight.version).toHaveProperty('sales_volume_total');

    const access = kvi.ctx.app.get(AccessService);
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
      const detail = BasketVersionDetailSchema.parse(
        (await kvi.admin.get(path)).body,
      );
      expect(detail.items[0]).not.toHaveProperty('sales_volume');
      expect(detail.items[0]).not.toHaveProperty('purchase_price');
      expect(detail.version).not.toHaveProperty('sales_volume_total');
    } finally {
      spy.mockRestore();
    }
  });

  it('First Price: prices of our stores move to the new version for the same SKUs', async () => {
    const baskets = BasketPageSchema.parse(
      (await kvi.admin.get('/baskets?q=FIRST')).body,
    );
    const basketId = baskets.items[0]?.id ?? '';
    const pricesOf = async (versionId: string) => {
      const [row] = await kvi.ctx.database.db
        .select({ value: count() })
        .from(ourStorePrices)
        .innerJoin(basketItems, eq(basketItems.id, ourStorePrices.basketItemId))
        .where(eq(basketItems.versionId, versionId));
      return row?.value ?? 0;
    };
    const content = await xlsxOf(
      updSheet(fixtureFileRows(FixtureSet.FirstPrice)),
    );
    const checked = basketSession(
      (
        await uploadFile(
          kvi.ctx.app,
          kvi.cookie,
          `/baskets/${basketId}/versions/imports`,
          { content, name: 'First Price.xlsx' },
          { valid_from: '2026-11-12' },
        )
      ).body,
    );
    const applied = basketSession(
      (
        await kvi.admin.post(
          `/baskets/${basketId}/versions/imports/${checked.id}/apply`,
        )
      ).body,
    );
    const previous = applied.result?.superseded_version?.id ?? '';
    expect(await pricesOf(previous)).toBeGreaterThan(0);
    expect(await pricesOf(applied.result?.version.id ?? '')).toBe(
      await pricesOf(previous),
    );
  });
});
