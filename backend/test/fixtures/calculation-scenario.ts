import { z } from 'zod';
import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { HttpHeader } from '../../src/common/constants/http-headers.constants';
import { AppTaskListSchema } from '../../src/modules/app-tasks/dto/app-task.dto';
import { TaskRowsResponseSchema } from '../../src/modules/app-rows/dto/task-rows.dto';
import { AppSessionSchema } from '../../src/modules/app-auth/dto/app-auth.dto';
import { IndexReportSchema } from '../../src/modules/indexes/dto/index-report.dto';
import { OperatorWithInvitationSchema } from '../../src/modules/operators/dto/operator.dto';
import {
  ReviewRowListSchema,
  ReviewStoreListSchema,
} from '../../src/modules/review/dto/review-views.dto';
import { LOGINS } from './admin-fixtures';
import { adminClient } from '../utils/admin-client';
import { appRowsClient } from '../utils/app-rows-client';
import { type DbTestApp, loginAs } from '../utils/create-db-test-app';
import { uploadFile } from '../utils/multipart';
import { clients, tokenOf } from '../utils/operator-access';
import { xlsxOf } from '../utils/xlsx-files';

/** Товары: наша цена и продажи за 10 дней. Числа — из docs/testing/scenarios.md, сценарий «Расчёт». */
export const SKUS = [
  { code: '100-1', name: 'Вода 1,5л', our: 5_000, qty: 100 },
  { code: '100-2', name: 'Масло 200г', our: 20_000, qty: 10 },
  { code: '100-3', name: 'Рис вес', our: 15_000, qty: 40 },
  { code: '100-4', name: 'Сок 1л', our: 12_000, qty: 20 },
  { code: '100-5', name: 'Сыр вес', our: 80_000, qty: 5 },
] as const;
const idOf = (body: unknown): string => {
  if (typeof body === 'object' && body !== null && 'id' in body) {
    return String(body.id);
  }
  throw new Error(`No id in ${JSON.stringify(body)}`);
};

/** Данные и действия сценария «Расчёт»: файлы, корзина, оператор, волна; сбор, проверка, утверждение. */
export async function calculationScenario(ctx: DbTestApp) {
  const chain: Record<string, string> = {};
  const cookie = await loginAs(ctx.app, LOGINS.superadmin);
  const superadmin = adminClient(ctx.app, cookie);
  const manager = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.manager));
  const approver = adminClient(
    ctx.app,
    await loginAs(ctx.app, LOGINS.approver),
  );

  const created = async (path: string, body: object): Promise<string> => {
    const response = await superadmin.post(path, body);
    if (response.status !== 201) {
      throw new Error(`${path}: ${JSON.stringify(response.body)}`);
    }
    return idOf(response.body);
  };
  const applyFile = async (
    path: string,
    rows: Parameters<typeof xlsxOf>[0],
  ) => {
    const upload = await uploadFile(ctx.app, cookie, path, {
      content: await xlsxOf(rows),
      name: 'file.xlsx',
    }).expect(HttpStatus.CREATED);
    expect(upload.body).toMatchObject({ can_apply: true });
    await superadmin
      .post(`${path}/${idOf(upload.body)}/apply`)
      .expect(HttpStatus.OK);
  };
  const region = ctx.fixtures.regions.tashkent;
  const city = await created('/cities', {
    region_id: region,
    name_ru: 'Ташкент',
  });
  const storeIds: string[] = [];
  for (const name of ['Makro', 'Havas', 'Baraka']) {
    chain[name] = await created('/chains', { name, kind: 'chain' });
    storeIds.push(
      await created('/stores', {
        chain_id: chain[name],
        city_id: city,
        name: `${name} 1`,
      }),
    );
  }
  const onePlusOne = await created('/promo-types', {
    code: 'one_plus_one',
    name_ru: '1+1',
    name_uz: '1+1',
    name_en: '1+1',
    index_rule: 'count',
    paid_qty: 1,
    free_qty: 1,
  });
  chain.onePlusOne = onePlusOne;
  await applyFile('/skus/imports', [
    ['КМ', 'Сап код', 'Наименование SKU', 'Категория товара'],
    ...SKUS.map((sku) => [1, sku.code, sku.name, 'Продукты']),
  ]);
  const basket = await created('/baskets', { code: 'CALC', name: 'Расчёт' });
  await applyFile(`/baskets/${basket}/versions/imports`, [
    ['Сап код', 'Розн цена Korzinka', 'Объём продаж 12.09 - 22.09'],
    ...SKUS.map((sku) => [sku.code, sku.our, sku.qty]),
  ]);
  for (const name of ['Makro', 'Havas', 'Baraka']) {
    await superadmin.post(`/baskets/${basket}/competitors`, {
      chain_id: chain[name],
    });
  }
  await superadmin.post(`/baskets/${basket}/stores`, { store_ids: storeIds });
  await superadmin.put(`/baskets/${basket}/schedule`, {
    frequency: 'week',
    start_weekday: 1,
    collection_days: 5,
  });
  const operator = OperatorWithInvitationSchema.parse(
    (
      await manager.post('/operators', {
        full_name: 'Оператор Расчётов',
        phone: '+998935550011',
        region_ids: [region],
      })
    ).body,
  );
  for (const id of storeIds) {
    await manager
      .put(`/assignments/stores/${id}`, { operator_id: operator.operator.id })
      .expect(HttpStatus.OK);
  }
  const c = clients(ctx.app);
  await c.bot.activate({
    token: tokenOf(operator.invitation.link),
    telegram_id: 111_222,
    phone: '+998935550011',
    language: 'ru',
  });
  const token = AppSessionSchema.parse(
    (await c.app.login(c.initData(111_222, ctx.clock.now()))).body,
  ).token;
  const app = appRowsClient(ctx.app, token);
  const generated = await superadmin.post(`/baskets/${basket}/waves/generate`);
  const body: unknown = generated.body;
  const { wave } = z.object({ wave: z.object({ id: z.uuid() }) }).parse(body);

  const post = (path: string, body: object = {}) =>
    request(ctx.app.getHttpServer())
      .post(`/api/v1/app${path}`)
      .set(HttpHeader.Authorization, `Bearer ${token}`)
      .send(body);
  const taskOf = async (store: string): Promise<string> => {
    const list = AppTaskListSchema.parse(
      (
        await request(ctx.app.getHttpServer())
          .get('/api/v1/app/tasks')
          .set(HttpHeader.Authorization, `Bearer ${token}`)
      ).body,
    );
    const task = list.assigned.find((item) => item.store.name === store);
    if (task === undefined) throw new Error(`No task for ${store}`);
    return task.id;
  };
  /** Маркет целиком: взять, внести все строки, завершить. */
  const collect = async (
    store: string,
    values: Readonly<Record<string, object>>,
  ) => {
    const taskId = await taskOf(store);
    await post(`/tasks/${taskId}/take`).expect(HttpStatus.OK);
    const rows = TaskRowsResponseSchema.parse(
      (await app.list(taskId)).body,
    ).rows;
    for (const row of rows) {
      const saved = await app.patch(row.id, {
        version: row.version,
        ...(values[row.sku.code] ?? { availability: 'oos' }),
      });
      if (saved.status !== 200) {
        throw new Error(`${row.sku.code}: ${JSON.stringify(saved.body)}`);
      }
    }
    await post(`/tasks/${taskId}/finish`).expect(HttpStatus.OK);
    return taskId;
  };
  const reviewRows = async (taskId: string) =>
    ReviewRowListSchema.parse(
      (await manager.get(`/review/stores/${taskId}/rows`)).body,
    ).items;
  const storesInReview = async () =>
    ReviewStoreListSchema.parse(
      (await manager.get(`/review/stores?wave_id=${wave.id}`)).body,
    ).items;
  const taskIdOf = async (store: string): Promise<string> => {
    const found = (await storesInReview()).find(
      (item) => item.store.name === store,
    );
    if (found === undefined) throw new Error(`No review store ${store}`);
    return found.task_id;
  };
  const versionOf = async (taskId: string): Promise<number | undefined> =>
    (await storesInReview()).find((item) => item.task_id === taskId)?.version;
  const approve = async (taskId: string) => {
    await manager
      .post(`/review/stores/${taskId}/send-to-approval`, {
        version: await versionOf(taskId),
      })
      .expect(HttpStatus.NO_CONTENT);
    await approver
      .post(`/review/stores/${taskId}/approve`, {
        version: await versionOf(taskId),
      })
      .expect(HttpStatus.NO_CONTENT);
  };
  const pi = async (official: boolean) => {
    const report = IndexReportSchema.parse(
      (
        await superadmin.get(
          `/indexes?wave_id=${wave.id}&slice=chain&official=${String(official)}`,
        )
      ).body,
    );
    return new Map(
      report.items.map((item) => [
        item.chain_id,
        { pi: item.pi, found: item.found, total: item.total },
      ]),
    );
  };

  return {
    chain,
    waveId: wave.id,
    app,
    superadmin,
    manager,
    post,
    collect,
    reviewRows,
    taskIdOf,
    versionOf,
    approve,
    pi,
  };
}

export type CalculationScenario = Awaited<
  ReturnType<typeof calculationScenario>
>;
