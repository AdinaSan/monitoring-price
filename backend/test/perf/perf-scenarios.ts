import { randomUUID } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { HttpHeader } from '../../src/common/constants/http-headers.constants';
import { RowAvailability } from '../../src/common/enums';
import { ExportJobSchema } from '../../src/modules/exports/dto/export.dto';
import { ExportProcessor } from '../../src/modules/exports/export.processor';
import { CollectionTicker } from '../../src/modules/queue/collection-ticker.service';
import type { PerfTargets } from './perf-targets';

/** Идентификаторы засеянных данных, по которым ходят сценарии. */
export interface PerfIds {
  operatorToken: string;
  /** Маркет оператора «в работе» (блокировка его) и его неотмеченные строки. */
  activeTaskId: string;
  freeRowIds: string[];
  /** Оператор без маркета и его «не начатый» маркет — взять / освободить. */
  takerToken: string;
  takeTaskId: string;
  /** Остальные операторы «в работе»: сессия и неотмеченные строки их маркета. */
  parallel: { token: string; rowIds: string[] }[];
  /** Собранные маркеты текущей волны: строки (id, версия) для «Принять выбранные». */
  collected: { taskId: string; rows: { id: string; version: number }[] }[];
  operatorId: string;
  currentWaveId: string;
  pastWaveId: string;
  adminCookie: string;
}

export interface PerfScenario {
  key: string;
  title: string;
  /** Цель ТЗ §12, мс; null — цели нет, смотрим на запросы. */
  targetMs: number | null;
  /** Повторов (по умолчанию — PERF_ITERATIONS). */
  iterations?: number;
  /** Подготовка повтора, вне замера. */
  prepare?(i: number): Promise<void>;
  /** Измеряемое действие; `i` — номер повтора. */
  run(i: number): Promise<void>;
  /** Уборка после повтора, вне замера. */
  cleanup?(i: number): Promise<void>;
}

export function perfScenarios(
  app: NestExpressApplication,
  ids: PerfIds,
  targets: PerfTargets,
): PerfScenario[] {
  const http = () => request(app.getHttpServer());
  const asOperator = (token: string) => `Bearer ${token}`;
  const adminGet = (path: string) =>
    http()
      .get(`/api/v1/admin${path}`)
      .set(HttpHeader.Cookie, ids.adminCookie)
      .expect(HttpStatus.OK)
      .then(() => undefined);
  const appGet = (path: string) =>
    http()
      .get(`/api/v1/app${path}`)
      .set(HttpHeader.Authorization, asOperator(ids.operatorToken))
      .expect(HttpStatus.OK)
      .then(() => undefined);
  const wave = `wave_id=${ids.currentWaveId}`;
  let exportId = '';

  return [
    {
      key: 'app.tasks',
      title: 'Mini App: «Мои задания»',
      targetMs: targets.skuListMs,
      run: () => appGet('/tasks'),
    },
    {
      key: 'app.rows',
      title: 'Mini App: список SKU маркета (корзина целиком)',
      targetMs: targets.skuListMs,
      run: () => appGet(`/tasks/${ids.activeTaskId}/rows`),
    },
    {
      key: 'app.row.save',
      title: 'Mini App: сохранение строки (PATCH)',
      targetMs: targets.rowSaveMs,
      run: async (i) => {
        await http()
          .patch(`/api/v1/app/rows/${ids.freeRowIds[i] ?? ''}`)
          .set(HttpHeader.Authorization, asOperator(ids.operatorToken))
          .set(HttpHeader.IdempotencyKey, randomUUID())
          .send({
            version: 1,
            availability: RowAvailability.InStock,
            shelf_price: 12_500,
          })
          .expect(HttpStatus.OK);
      },
    },
    {
      key: 'app.take',
      title: 'Mini App: взять маркет (блокировка)',
      targetMs: targets.rowSaveMs,
      run: async () => {
        await http()
          .post(`/api/v1/app/tasks/${ids.takeTaskId}/take`)
          .set(HttpHeader.Authorization, asOperator(ids.takerToken))
          .send({ release_current: false })
          .expect(HttpStatus.OK);
      },
      cleanup: async () => {
        await http()
          .post(`/api/v1/app/tasks/${ids.takeTaskId}/release`)
          .set(HttpHeader.Authorization, asOperator(ids.takerToken))
          .send({})
          .expect(HttpStatus.NO_CONTENT);
      },
    },
    {
      key: 'admin.review.stores',
      title: 'Админка: проверка — маркеты волны',
      targetMs: targets.adminListMs,
      run: () => adminGet(`/review/stores?${wave}`),
    },
    {
      key: 'admin.review.rows',
      title: 'Админка: проверка — строки маркета',
      targetMs: targets.adminListMs,
      run: () =>
        adminGet(`/review/stores/${ids.collected[0]?.taskId ?? ''}/rows`),
    },
    {
      key: 'admin.accept.bulk',
      title: 'Админка: «Принять выбранные» (все строки маркета)',
      targetMs: targets.adminListMs,
      run: async (i) => {
        const market = ids.collected[i + 1];
        if (market === undefined) throw new Error('not enough collected tasks');
        await http()
          .post('/api/v1/admin/rows/accept-bulk')
          .set(HttpHeader.Cookie, ids.adminCookie)
          .send({
            items: market.rows.map((row) => ({
              row_id: row.id,
              version: row.version,
            })),
          })
          .expect(HttpStatus.OK);
      },
    },
    {
      key: 'admin.dashboard',
      title: 'Админка: дашборд (сводка)',
      targetMs: targets.adminListMs,
      run: () => adminGet(`/dashboard?${wave}`),
    },
    {
      key: 'admin.dashboard.matrix',
      title: 'Админка: дашборд — матрица маркеты × корзины',
      targetMs: targets.adminListMs,
      run: () => adminGet(`/dashboard/matrix?${wave}`),
    },
    {
      key: 'admin.dashboard.attention',
      title: 'Админка: дашборд — «Требуют внимания»',
      targetMs: targets.adminListMs,
      run: () => adminGet(`/dashboard/attention?${wave}`),
    },
    {
      key: 'admin.dashboard.live',
      title: 'Админка: дашборд — кто сейчас в маркете',
      targetMs: targets.adminListMs,
      run: () => adminGet(`/dashboard/live?${wave}`),
    },
    {
      key: 'admin.operators',
      title: 'Админка: операторы с активностью',
      targetMs: targets.adminListMs,
      run: () => adminGet('/operators'),
    },
    {
      key: 'admin.operator.stats',
      title: 'Админка: статистика оператора за квартал',
      targetMs: targets.adminListMs,
      run: () =>
        adminGet(
          `/operators/${ids.operatorId}/stats?from=2026-09-21&to=2026-12-20&group_by=week`,
        ),
    },
    {
      key: 'admin.photos',
      title: 'Админка: лента фото',
      targetMs: targets.adminListMs,
      run: () => adminGet('/photos'),
    },
    {
      key: 'admin.pi',
      title: 'Админка: PI прошлой волны',
      targetMs: targets.adminListMs,
      run: () => adminGet(`/pi?wave_id=${ids.pastWaveId}`),
    },
    {
      key: 'export.build',
      title: 'Экспорт волны в xlsx (сборка файла)',
      targetMs: targets.exportMs,
      iterations: 2,
      prepare: async () => {
        const res = await http()
          .post('/api/v1/admin/exports')
          .set(HttpHeader.Cookie, ids.adminCookie)
          .send({ wave_id: ids.pastWaveId })
          .expect(HttpStatus.ACCEPTED);
        exportId = ExportJobSchema.parse(res.body).id;
      },
      run: async () => {
        if (!(await app.get(ExportProcessor).process(exportId))) {
          throw new Error(`export ${exportId} was not built`);
        }
      },
    },
    {
      key: 'tick',
      title: 'Минутный тик сбора (истечение блокировок, очереди)',
      targetMs: null,
      run: async () => {
        await app.get(CollectionTicker).run();
      },
    },
  ];
}
