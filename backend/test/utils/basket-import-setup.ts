import type request from 'supertest';
import { BasketImportSessionSchema } from '../../src/modules/basket-versions/dto/basket-import.dto';
import { BasketPageSchema } from '../../src/modules/baskets/dto/basket.dto';
import { GenerateWaveResultSchema } from '../../src/modules/waves/dto/wave-actions.dto';
import { LOGINS } from '../fixtures/admin-fixtures';
import { type AdminClient, adminClient } from './admin-client';
import { type BasketFileRow, updSheet } from './basket-xlsx';
import { createDbTestApp, type DbTestApp, loginAs } from './create-db-test-app';
import { seedDevData, setClock } from './dev-seed';
import { uploadFile } from './multipart';
import { xlsxOf } from './xlsx-files';

/** Понедельник по Ташкенту: волна KVI создаётся «сейчас» из активной версии v2 dev-сида. */
const MONDAY = new Date('2026-12-07T10:00:00+05:00');
/** Начало версии = дата файла KVI: акции из файла (до 05.11) ещё действуют. */
export const KVI_VALID_FROM = '2026-11-04';
export const KVI_FILE_NAME = 'KVI 07.12.2026.xlsx';

export interface KviImportContext {
  ctx: DbTestApp;
  cookie: string;
  admin: AdminClient;
  basketId: string;
  /** Волна KVI, созданная до загрузки (на версии 2). */
  waveId: string;
}

/** Приложение с dev-сидом, вход суперадмина, корзина KVI и текущая волна по ней. */
export async function setupKviImport(): Promise<KviImportContext> {
  const ctx = await createDbTestApp();
  await seedDevData(ctx.database.db);
  setClock(ctx.clock, MONDAY);
  const cookie = await loginAs(ctx.app, LOGINS.superadmin);
  const admin = adminClient(ctx.app, cookie);
  const baskets = BasketPageSchema.parse(
    (await admin.get('/baskets?q=KVI')).body,
  );
  const basketId =
    baskets.items.find((basket) => basket.code === 'KVI')?.id ?? '';
  const wave = GenerateWaveResultSchema.parse(
    (await admin.post(`/baskets/${basketId}/waves/generate`)).body,
  );
  return { ctx, cookie, admin, basketId, waveId: wave.wave.id };
}

/** Загрузка файла версии KVI (строки — как в upd.xlsx). */
export async function uploadKvi(
  kvi: KviImportContext,
  rows: readonly BasketFileRow[],
  fields: Readonly<Record<string, string>> = { valid_from: KVI_VALID_FROM },
): Promise<request.Response> {
  const content = await xlsxOf(updSheet(rows));
  return uploadFile(
    kvi.ctx.app,
    kvi.cookie,
    `/baskets/${kvi.basketId}/versions/imports`,
    { content, name: KVI_FILE_NAME },
    fields,
  );
}

export const importPath = (kvi: KviImportContext, id: string, suffix = '') =>
  `/baskets/${kvi.basketId}/versions/imports/${id}${suffix}`;

export const basketSession = (body: unknown) =>
  BasketImportSessionSchema.parse(body);
