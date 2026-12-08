import { HttpStatus } from '@nestjs/common';
import { HistoryImportSessionSchema } from '../../src/modules/history-import/dto/history-import.dto';
import { LOGINS } from '../fixtures/admin-fixtures';
import {
  historyFile,
  type IndexesFixture,
  seedIndexesFixture,
  W45_ROWS,
} from '../fixtures/indexes-fixture';
import { adminHttp } from './admin-http';
import { createDbTestApp, type DbTestApp, loginAs } from './create-db-test-app';
import { uploadFile } from './multipart';

/** Приложение для e2e индексов: корзина KVI, сотрудники и прошлые волны W45 из Excel. */
export interface IndexesTestApp {
  ctx: DbTestApp;
  fixture: IndexesFixture;
  superadmin: string;
  /** Менеджер Ташкента: Самарканд для него чужой. */
  manager: string;
  /** Прошлые волны W45 из Excel: Ташкент и Самарканд. */
  w45: string;
  w45Samarkand: string;
}

export const UNKNOWN_ID = '019a8d2e-4c10-7f00-8000-0000000000ff';

export async function createIndexesTestApp(): Promise<IndexesTestApp> {
  const ctx = await createDbTestApp();
  const fixture = await seedIndexesFixture(ctx);
  const superadmin = await loginAs(ctx.app, LOGINS.superadmin);
  const manager = await loginAs(ctx.app, LOGINS.manager);
  const http = adminHttp(() => ctx);
  const importWave = async (regionId: string): Promise<string> => {
    const draft = HistoryImportSessionSchema.parse(
      (
        await uploadFile(
          ctx.app,
          superadmin,
          '/history-waves/imports',
          { content: await historyFile(W45_ROWS), name: 'KVI W45.xlsx' },
          {
            basket_id: fixture.basketId,
            region_id: regionId,
            wave_date: '2026-11-02',
          },
        ).expect(HttpStatus.CREATED)
      ).body,
    );
    const applied = HistoryImportSessionSchema.parse(
      (
        await http(
          'post',
          `/history-waves/imports/${draft.id}/apply`,
          superadmin,
        ).expect(HttpStatus.OK)
      ).body,
    );
    return applied.result?.history_wave_id ?? '';
  };
  return {
    ctx,
    fixture,
    superadmin,
    manager,
    w45: await importWave(ctx.fixtures.regions.tashkent),
    w45Samarkand: await importWave(ctx.fixtures.regions.samarkand),
  };
}

/** GET в API админки с ожиданием 200; тело — для разбора схемой ответа. */
export async function getOk(
  app: IndexesTestApp,
  path: string,
  cookie = app.superadmin,
): Promise<unknown> {
  const response = await adminHttp(() => app.ctx)('get', path, cookie).expect(
    HttpStatus.OK,
  );
  const body: unknown = response.body;
  return body;
}
