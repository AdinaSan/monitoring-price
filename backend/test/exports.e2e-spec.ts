import { HttpStatus } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { strFromU8, unzipSync } from 'fflate';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { MarketStatus, NotificationEvent } from '../src/common/enums';
import { FileStorage } from '../src/common/storage/file-storage';
import {
  basketItemCommercials,
  basketItems,
  emailOutbox,
  exportPhotoLinkOpens,
  photos,
  rowPhotos,
  taskRows,
  tasks,
} from '../src/database/schema';
import {
  ExportJobListSchema,
  ExportJobSchema,
} from '../src/modules/exports/dto/export.dto';
import { ExportProcessor } from '../src/modules/exports/export.processor';
import { LOGINS } from './fixtures/admin-fixtures';
import { seedAppRowsFixture } from './fixtures/app-rows-fixture';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const BASE = '/api/v1/admin/exports';
const PHOTO_KEY = 'photos/export-test.jpg';
const PHOTO_BYTES = Buffer.from('jpeg-bytes');
const OUR = [12_000, 8_000, 5_000];

describe('Exports xlsx (BE-5.10, BE-5.11, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let waveId: string;
  const http = () => request(ctx.app.getHttpServer());
  const create = async (body: object) =>
    ExportJobSchema.parse(
      (
        await http()
          .post(BASE)
          .set(HttpHeader.Cookie, superadmin)
          .send(body)
          .expect(HttpStatus.ACCEPTED)
      ).body,
    );
  const get = async (id: string) =>
    ExportJobSchema.parse(
      (
        await http()
          .get(`${BASE}/${id}`)
          .set(HttpHeader.Cookie, superadmin)
          .expect(HttpStatus.OK)
      ).body,
    );

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    await seedAppRowsFixture(ctx);
    const { db } = ctx.database;
    const items = await db
      .select({ id: basketItems.id })
      .from(basketItems)
      .orderBy(asc(basketItems.sortOrder));
    for (const [index, item] of items.entries()) {
      await db
        .update(basketItems)
        .set({ ourPrice: OUR[index] ?? 1_000 })
        .where(eq(basketItems.id, item.id));
      await db
        .insert(basketItemCommercials)
        .values({ basketItemId: item.id, salesQty: 10 });
    }
    const [approved] = await db
      .select({
        id: tasks.id,
        waveId: tasks.waveId,
        operatorId: tasks.operatorId,
      })
      .from(tasks)
      .where(eq(tasks.status, MarketStatus.Approved));
    waveId = approved?.waveId ?? '';
    const [row] = await db
      .select({ id: taskRows.id })
      .from(taskRows)
      .where(eq(taskRows.taskId, approved?.id ?? ''));
    await ctx.app.get(FileStorage).put(PHOTO_KEY, PHOTO_BYTES);
    const [photo] = await db
      .insert(photos)
      .values({
        taskId: approved?.id ?? '',
        operatorId: approved?.operatorId ?? '',
        fileKey: PHOTO_KEY,
        mimeType: 'image/jpeg',
        sizeBytes: PHOTO_BYTES.length,
      })
      .returning();
    await db
      .insert(rowPhotos)
      .values({ rowId: row?.id ?? '', photoId: photo?.id ?? '' });
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('queues, builds in the background, downloads the template workbook and mails the author', async () => {
    const job = await create({ wave_id: waveId });
    expect(job).toMatchObject({
      status: 'queued',
      is_draft: false,
      file_name: null,
    });
    await ctx.app.get(ExportProcessor).drain();
    const done = await get(job.id);
    expect(done.status).toBe('completed');
    expect(done.file_name).toMatch(/^.+_2026-\d{2}-\d{2}_W49\.xlsx$/);

    const file = await http()
      .get(`${BASE}/${job.id}/file`)
      .set(HttpHeader.Cookie, superadmin)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          callback(null, Buffer.concat(chunks));
        });
      })
      .expect(HttpStatus.OK);
    expect(file.headers['content-disposition']).toContain('.xlsx');
    const body: unknown = file.body;
    if (!Buffer.isBuffer(body)) throw new Error('no file body');
    const entries = unzipSync(new Uint8Array(body));
    const main = strFromU8(
      entries['xl/worksheets/sheet1.xml'] ?? new Uint8Array(),
    );
    expect(main).toContain('<f t="array" ref="R3">IFERROR(');
    expect(Object.keys(entries)).toEqual(
      expect.arrayContaining([
        'xl/worksheets/sheet2.xml',
        'xl/worksheets/sheet3.xml',
      ]),
    );
    const shared = strFromU8(
      entries['xl/sharedStrings.xml'] ?? new Uint8Array(),
    );
    expect(shared).toContain('/api/v1/admin/photos/');

    const mail = await ctx.database.db
      .select({ event: emailOutbox.event })
      .from(emailOutbox)
      .where(eq(emailOutbox.event, NotificationEvent.ExportReady));
    expect(mail).toHaveLength(1);

    await http()
      .post(`${BASE}/${job.id}/retry`)
      .set(HttpHeader.Cookie, superadmin)
      .expect(HttpStatus.CONFLICT);
    const list = ExportJobListSchema.parse(
      (
        await http()
          .get(BASE)
          .set(HttpHeader.Cookie, superadmin)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(list.items[0]?.id).toBe(job.id);
  });

  it('temporary photo links open without login, are logged and can be revoked', async () => {
    const job = await create({
      wave_id: waveId,
      photo_link_mode: 'temporary',
      include_details: false,
    });
    await ctx.app.get(ExportProcessor).drain();
    const download = await http()
      .get(`${BASE}/${job.id}/file`)
      .set(HttpHeader.Cookie, superadmin)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          callback(null, Buffer.concat(chunks));
        });
      });
    const body: unknown = download.body;
    if (!Buffer.isBuffer(body)) throw new Error('no file body');
    const entries = unzipSync(new Uint8Array(body));
    expect(entries['xl/worksheets/sheet3.xml']).toBeUndefined();
    const shared = strFromU8(
      entries['xl/sharedStrings.xml'] ?? new Uint8Array(),
    );
    const link = /\/api\/v1\/public\/export-photos\/([\w-]+)/.exec(shared);
    expect(link).not.toBeNull();
    const path = link?.[0] ?? '';

    const opened = await http().get(path).expect(HttpStatus.OK);
    const photoBody: unknown = opened.body;
    expect(Buffer.isBuffer(photoBody) && photoBody.equals(PHOTO_BYTES)).toBe(
      true,
    );
    const opens = await ctx.database.db.select().from(exportPhotoLinkOpens);
    expect(opens).toHaveLength(1);

    await http()
      .post(`${BASE}/${job.id}/revoke-links`)
      .set(HttpHeader.Cookie, superadmin)
      .expect(HttpStatus.OK);
    await http().get(path).expect(HttpStatus.FORBIDDEN);
    await http()
      .get('/api/v1/public/export-photos/not-a-real-token-at-all-xx')
      .expect(HttpStatus.FORBIDDEN);
  });

  it('an unknown wave is 404; draft exports are marked', async () => {
    await http()
      .post(BASE)
      .set(HttpHeader.Cookie, superadmin)
      .send({ wave_id: '019a8d2e-4c10-7f00-8000-0000000000ff' })
      .expect(HttpStatus.NOT_FOUND);
    const draft = await create({ wave_id: waveId, draft: true });
    await ctx.app.get(ExportProcessor).drain();
    expect((await get(draft.id)).file_name).toMatch(/_draft\.xlsx$/);
  });
});
