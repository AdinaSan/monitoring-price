import { randomUUID } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { HttpHeader } from '../../src/common/constants/http-headers.constants';
import { PromoIndexRule, RowAvailability } from '../../src/common/enums';
import { PromoTypeSchema } from '../../src/modules/promo-types/dto/promo-type.dto';
import { SyncRowsResponseSchema } from '../../src/modules/app-rows/dto/offline-sync.dto';
import type { PerfIds, PerfScenario } from './perf-scenarios';
import type { PerfTargets } from './perf-targets';

/** Офлайн-синхронизация берёт строки с конца списка свободных (сохранение — с начала). */
const SYNC_ROWS_FROM_END = 1;

/**
 * Одновременные сохранения строк и сценарии запросов, под которые добавлены индексы
 * миграции 0019 (BE-6.03): офлайн-очередь (`task_locks` по заданию — «брал ли маркет»),
 * маркеты оператора в волне и удаление типа промо (`task_rows.promo_type_id`).
 */
export function perfExtraScenarios(
  app: NestExpressApplication,
  ids: PerfIds,
  targets: PerfTargets,
  concurrency: number,
): PerfScenario[] {
  const http = () => request(app.getHttpServer());
  let promoTypeId = '';

  return [
    {
      // Чужой маркет, который оператор не брал: проверка «брал ли» (task_locks по заданию)
      // и отказ `rejected` — путь каждой строки, пришедшей после истечения блокировки.
      key: 'app.sync',
      title: 'Mini App: офлайн-очередь после истечения блокировки',
      targetMs: targets.rowSaveMs,
      run: async (i) => {
        const rowId =
          ids.freeRowIds[ids.freeRowIds.length - SYNC_ROWS_FROM_END - i] ?? '';
        const res = await http()
          .post('/api/v1/app/sync/rows')
          .set(HttpHeader.Authorization, `Bearer ${ids.takerToken}`)
          .send({
            items: [
              {
                key: randomUUID(),
                row_id: rowId,
                saved_at: new Date().toISOString(),
                change: {
                  version: 1,
                  availability: RowAvailability.InStock,
                  shelf_price: 13_000,
                },
              },
            ],
          })
          .expect(HttpStatus.OK);
        SyncRowsResponseSchema.parse(res.body);
      },
    },
    {
      // ТЗ §12: до 50 операторов одновременно — `concurrency` сохранений разом, по кругу между
      // операторами «в работе» (у каждого свой маркет), каждая — своя строка. Время — до
      // последнего ответа; PGlite выполняет запросы по очереди, так что это верхняя оценка.
      key: 'app.row.save.parallel',
      title: `Mini App: ${String(concurrency)} сохранений строк одновременно`,
      targetMs: targets.rowSaveMs,
      run: async (i) => {
        const operators = ids.parallel.length;
        const perOperator = Math.ceil(concurrency / operators);
        await Promise.all(
          Array.from({ length: concurrency }, (_, k) => {
            const { token, rowIds } = ids.parallel[k % operators] ?? {
              token: '',
              rowIds: [],
            };
            const rowId = rowIds[i * perOperator + Math.floor(k / operators)];
            return http()
              .patch(`/api/v1/app/rows/${rowId ?? ''}`)
              .set(HttpHeader.Authorization, `Bearer ${token}`)
              .set(HttpHeader.IdempotencyKey, randomUUID())
              .send({
                version: 1,
                availability: RowAvailability.InStock,
                shelf_price: 11_000,
              })
              .expect(HttpStatus.OK);
          }),
        );
      },
    },
    {
      key: 'admin.operator.markets',
      title: 'Админка: маркеты оператора в волне',
      targetMs: targets.adminListMs,
      run: async () => {
        await http()
          .get(`/api/v1/admin/operators/${ids.operatorId}/markets`)
          .set(HttpHeader.Cookie, ids.adminCookie)
          .expect(HttpStatus.OK);
      },
    },
    {
      key: 'admin.promo.delete',
      title: 'Админка: удалить неиспользованный тип промо',
      targetMs: targets.adminListMs,
      prepare: async () => {
        const res = await http()
          .post('/api/v1/admin/promo-types')
          .set(HttpHeader.Cookie, ids.adminCookie)
          .send({
            name_ru: 'Проба',
            name_uz: 'Proba',
            name_en: 'Probe',
            index_rule: PromoIndexRule.Exclude,
          })
          .expect(HttpStatus.CREATED);
        promoTypeId = PromoTypeSchema.parse(res.body).id;
      },
      run: async () => {
        await http()
          .delete(`/api/v1/admin/promo-types/${promoTypeId}`)
          .set(HttpHeader.Cookie, ids.adminCookie)
          .expect(HttpStatus.OK);
      },
    },
  ];
}
