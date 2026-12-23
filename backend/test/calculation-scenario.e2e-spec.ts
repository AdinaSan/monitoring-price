import { writeFileSync } from 'node:fs';
import { HttpStatus } from '@nestjs/common';
import { RowAvailability } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { TaskRowsResponseSchema } from '../src/modules/app-rows/dto/task-rows.dto';
import { ExportProcessor } from '../src/modules/exports/export.processor';
import { MarketMedianSchema } from '../src/modules/indexes/dto/market-median.dto';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
} from './utils/create-db-test-app';
import { errorOf } from './utils/operator-access';
import { binaryBody, fileOf } from './utils/xlsx-files';
import {
  calculationScenario,
  SKUS,
  type CalculationScenario,
} from './fixtures/calculation-scenario';
import { z } from 'zod';
const [WATER, BUTTER, RICE, JUICE, CHEESE] = SKUS.map((sku) => sku.code);

const EXPECTED = {
  // (5 000×100 + 20 000×10 + 15 000×40 + 12 000×20) / (4 500×100 + 22 000×10 + 15 000×40 + 10 000×20)
  makro: 1_540_000 / 1_470_000,
  // (… + 80 000×5) / (5 200×100 + 19 000×10 + 16 000×40 + 12 500×20 + 78 000×5)
  havas: 1_940_000 / 1_990_000,
  // Черновик: только вода, 5 000×100 / 4 800×100
  baraka: 500_000 / 480_000,
  waterMedian: 4_800,
  // 4 800 + 20 500 + 15 500 + 16 250 + 78 000
  basketCost: 135_050,
};

/**
 * Сквозной сценарий через API, как работают люди: файлы → корзина → волна → сбор тремя маркетами
 * (аналог, 1+1, «нет в наличии», опечатка) → проверка → утверждение → PI, медиана, выгрузка.
 */
describe('Calculation scenario: from Excel files to the official PI (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let run: CalculationScenario;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    run = await calculationScenario(ctx);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('collects three stores; the operator never sees our price or sales', async () => {
    const shelf = (shelf_price: number) => ({
      availability: 'in',
      shelf_price,
    });
    const makro = await run.collect('Makro 1', {
      [WATER ?? '']: shelf(4_500),
      [BUTTER ?? '']: shelf(22_000),
      // Аналог 900 г за 13 500 → 15 000 за нашу фасовку 1 кг
      [RICE ?? '']: {
        availability: 'analog',
        shelf_price: 13_500,
        analog: { brand: 'Asl', pack_qty: 900, pack_unit: 'g' },
      },
      // 1+1: 20 000 за две → 10 000 за штуку
      [JUICE ?? '']: {
        ...shelf(20_000),
        promo: { type_id: run.chain.onePlusOne },
      },
    });
    await run.collect('Havas 1', {
      [WATER ?? '']: shelf(5_200),
      [BUTTER ?? '']: shelf(19_000),
      [RICE ?? '']: shelf(16_000),
      [JUICE ?? '']: shelf(12_500),
      // Опечатка: в 2,5 раза дороже нашей → «Внимание»
      [CHEESE ?? '']: shelf(200_000),
    });
    await run.collect('Baraka 1', { [WATER ?? '']: shelf(4_800) });
    const body = JSON.stringify((await run.app.list(makro)).body);
    expect(body).not.toMatch(/our_price|sales_qty|purchase|turnover/);
  });

  it('draft PI: the ×2.5 price is held out, unapproved stores are not official', async () => {
    const draft = await run.pi(false);
    expect(draft.get(run.chain.Makro ?? '')?.pi).toBeCloseTo(EXPECTED.makro, 6);
    expect(draft.get(run.chain.Baraka ?? '')?.pi).toBeCloseTo(
      EXPECTED.baraka,
      6,
    );
    // Без сыра: 1 540 000 / (520 000 + 190 000 + 640 000 + 250 000)
    expect(draft.get(run.chain.Havas ?? '')).toMatchObject({
      found: 4,
      total: 5,
    });
    expect(draft.get(run.chain.Havas ?? '')?.pi).toBeCloseTo(
      1_540_000 / 1_600_000,
      6,
    );
    const official = await run.pi(true);
    expect([...official.values()].every((item) => item.pi === null)).toBe(true);
  });

  it('review: «Внимание» blocks sending; the office corrects the typo and both stores are approved', async () => {
    const havas = await run.taskIdOf('Havas 1');
    const blocked = await run.manager.post(
      `/review/stores/${havas}/send-to-approval`,
      { version: await run.versionOf(havas) },
    );
    expect(blocked.status).toBe(HttpStatus.CONFLICT);
    for (const taskId of [await run.taskIdOf('Makro 1'), havas]) {
      for (const row of await run.reviewRows(taskId)) {
        const fix =
          row.sku.code === CHEESE &&
          row.availability === RowAvailability.InStock;
        const accepted = await run.manager.post(`/rows/${row.id}/accept`, {
          version: row.version,
          ...(fix ? { shelf_price: 78_000 } : {}),
        });
        expect([row.sku.code, accepted.status]).toEqual([row.sku.code, 200]);
      }
      await run.approve(taskId);
    }
  });

  it('official PI equals the hand calculation; the unapproved store stays out', async () => {
    const official = await run.pi(true);
    expect(official.get(run.chain.Makro ?? '')).toMatchObject({
      found: 4,
      total: 5,
    });
    expect(official.get(run.chain.Makro ?? '')?.pi).toBeCloseTo(
      EXPECTED.makro,
      6,
    );
    expect(official.get(run.chain.Havas ?? '')).toMatchObject({
      found: 5,
      total: 5,
    });
    expect(official.get(run.chain.Havas ?? '')?.pi).toBeCloseTo(
      EXPECTED.havas,
      6,
    );
    expect(official.get(run.chain.Baraka ?? '')?.pi ?? null).toBeNull();
  });

  it('PI, baskets and the category report show the same official PI', async () => {
    const wave = `wave_id=${run.waveId}&official=true`;
    const Items = z.object({
      items: z.array(
        z.object({
          slice: z.string().optional(),
          chain_id: z.string(),
          pi: z.number(),
        }),
      ),
    });
    for (const path of [
      `/pi?${wave}`,
      '/indexes/baskets?official=true',
      `/indexes/report?${wave}&by=category`,
      `/indexes/report?${wave}&by=km`,
    ]) {
      const { items } = Items.parse((await run.superadmin.get(path)).body);
      const of = (chainId: string | undefined) =>
        items
          .filter((item) => item.chain_id === chainId)
          .map((item) => item.pi);
      for (const [name, expected] of [
        ['Makro', EXPECTED.makro],
        ['Havas', EXPECTED.havas],
      ] as const) {
        const values = of(run.chain[name]);
        expect(values.length).toBeGreaterThan(0);
        for (const value of values) expect(value).toBeCloseTo(expected, 6);
      }
      expect(of(run.chain.Baraka)).toEqual([]);
    }
  });

  it('dashboard coverage counts collected prices; the basket cost widget uses price tags', async () => {
    const dashboard = await run.superadmin.get(
      `/dashboard?wave_id=${run.waveId}`,
    );
    // 4 + 5 + 1 цена из 15 строк
    expect(dashboard.body).toMatchObject({
      tasks: { total: 3, approved: 2, collected: 1 },
      price_coverage: { value: 10 / 15 },
    });
    const cost = await run.superadmin.get('/widgets/basket_cost');
    // Q-55: медианы ценников без правил акций — сок (20 000 + 12 500) / 2, а не (10 000 + 12 500) / 2
    expect(cost.body).toMatchObject({
      baskets: [{ points: [{ cost: EXPECTED.basketCost, skus_found: 5 }] }],
    });
  });

  it('market median needs three competitors', async () => {
    const median = MarketMedianSchema.parse(
      (
        await run.superadmin.get(
          `/indexes/market-median?wave_id=${run.waveId}&official=false`,
        )
      ).body,
    );
    const of = (code: string | undefined) =>
      median.items.find((item) => item.sku.code === code);
    expect(of(WATER)).toMatchObject({
      median: EXPECTED.waterMedian,
      min_price: 4_500,
      max_price: 5_200,
      competitors_found: 3,
    });
    expect(of(BUTTER)).toMatchObject({ median: null, competitors_found: 2 });
  });

  it('the exported workbook is built from the same data', async () => {
    const job = await run.superadmin.post('/exports', { wave_id: run.waveId });
    expect(job.status).toBeLessThan(300);
    await ctx.app.get(ExportProcessor).drain();
    const file = await run.superadmin
      .get(`/exports/${z.object({ id: z.uuid() }).parse(job.body).id}/file`)
      .buffer(true)
      .parse(binaryBody)
      .expect(HttpStatus.OK);
    const workbook = fileOf(file.body);
    expect(workbook.length).toBeGreaterThan(1_000);
    // SCENARIO_XLSX=<путь> — сохранить книгу, чтобы пересчитать формулы в Excel или LibreOffice.
    const target = process.env.SCENARIO_XLSX;
    if (target !== undefined) writeFileSync(target, workbook);
  });

  it('an approved store is final: the operator cannot change it', async () => {
    const makro = await run.taskIdOf('Makro 1');
    const again = await run.post(`/tasks/${makro}/take`);
    expect(again.status).toBe(HttpStatus.FORBIDDEN);
    expect(errorOf(again.body).code).toBe(ErrorCode.TASK_NOT_AVAILABLE);
    const [row] = TaskRowsResponseSchema.parse(
      (await run.app.list(makro)).body,
    ).rows;
    const edit = await run.app.patch(row?.id ?? '', {
      version: row?.version,
      availability: 'in',
      shelf_price: 1_000,
    });
    expect(edit.status).toBeGreaterThanOrEqual(400);
    expect(Object.values(ErrorCode)).toContain(errorOf(edit.body).code);
  });
});
