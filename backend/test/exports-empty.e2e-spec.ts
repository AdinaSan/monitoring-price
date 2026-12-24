import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { ExportStatus, MarketStatus } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { exportJobs, tasks } from '../src/database/schema';
import { ExportJobSchema } from '../src/modules/exports/dto/export.dto';
import { ExportPreviewSchema } from '../src/modules/exports/dto/export-preview.dto';
import { ExportProcessor } from '../src/modules/exports/export.processor';
import { LOGINS } from './fixtures/admin-fixtures';
import { seedAppRowsFixture } from './fixtures/app-rows-fixture';
import { adminHttp, errorOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const DEFAULT_TTL_DAYS = 30;
const UNKNOWN_ID = '019a8d2e-4c10-7f00-8000-0000000000ff';

/** AD-14.02: выгрузка без единого подходящего маркета не создаёт пустой файл. */
describe('Exports: nothing to export (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let manager: string;
  /** W49: один утверждённый маркет; W50: один собранный, утверждённых нет; W51: в Самарканде ничего не отмечено. */
  let approvedWave: string;
  let collectedWave: string;
  const http = adminHttp(() => ctx);
  const waveWith = async (status: MarketStatus) => {
    const [task] = await ctx.database.db
      .select({ waveId: tasks.waveId })
      .from(tasks)
      .where(eq(tasks.status, status));
    return task?.waveId ?? '';
  };
  const setStatus = (waveId: string, status: MarketStatus) =>
    ctx.database.db
      .update(tasks)
      .set({
        status,
        approvedAt: status === MarketStatus.Approved ? new Date() : null,
      })
      .where(eq(tasks.waveId, waveId));

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
    await seedAppRowsFixture(ctx);
    approvedWave = await waveWith(MarketStatus.Approved);
    collectedWave = await waveWith(MarketStatus.Collected);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('preview counts the markets of the collection and gives the link lifetime', async () => {
    const preview = async (waveId: string, cookie = superadmin) =>
      ExportPreviewSchema.parse(
        (
          await http(
            'get',
            `/exports/preview?wave_id=${waveId}`,
            cookie,
          ).expect(HttpStatus.OK)
        ).body,
      );
    expect(await preview(approvedWave)).toEqual({
      markets_total: 1,
      markets_approved: 1,
      markets_with_prices: 1,
      temporary_link_ttl_days: DEFAULT_TTL_DAYS,
    });
    expect(await preview(collectedWave, manager)).toMatchObject({
      markets_total: 1,
      markets_approved: 0,
      markets_with_prices: 1,
    });
  });

  it('preview: foreign region 403, unknown collection 404, another region is empty', async () => {
    const { samarkand } = ctx.fixtures.regions;
    const path = `/exports/preview?wave_id=${approvedWave}&region_id=${samarkand}`;
    await http('get', path, manager).expect(HttpStatus.FORBIDDEN);
    await http(
      'get',
      `/exports/preview?wave_id=${UNKNOWN_ID}`,
      superadmin,
    ).expect(HttpStatus.NOT_FOUND);
    const empty = await http('get', path, superadmin).expect(HttpStatus.OK);
    expect(empty.body).toMatchObject({ markets_total: 0, markets_approved: 0 });
  });

  it('approved only without approved markets is 409 and creates no job; a draft is allowed', async () => {
    const refused = await http('post', '/exports', superadmin, {
      wave_id: collectedWave,
    }).expect(HttpStatus.CONFLICT);
    expect(errorOf(refused.body)).toMatchObject({
      code: ErrorCode.EXPORT_NOTHING_TO_EXPORT,
      details: { reason: 'no_approved_markets' },
    });
    expect(await ctx.database.db.select().from(exportJobs)).toHaveLength(0);
    await http('post', '/exports', superadmin, {
      wave_id: collectedWave,
      draft: true,
    }).expect(HttpStatus.ACCEPTED);
  });

  it('a draft without a single marked row is 409 too', async () => {
    const refused = await http('post', '/exports', superadmin, {
      wave_id: await waveWith(MarketStatus.NotStarted),
      region_ids: [ctx.fixtures.regions.samarkand],
      draft: true,
    }).expect(HttpStatus.CONFLICT);
    expect(errorOf(refused.body)).toMatchObject({
      code: ErrorCode.EXPORT_NOTHING_TO_EXPORT,
      details: { reason: 'no_collected_prices' },
    });
  });

  it('the market was returned while the job was queued: the job fails with a clear text, retry is refused', async () => {
    const created = ExportJobSchema.parse(
      (
        await http('post', '/exports', superadmin, {
          wave_id: approvedWave,
        }).expect(HttpStatus.ACCEPTED)
      ).body,
    );
    await setStatus(approvedWave, MarketStatus.Rework);
    await ctx.app.get(ExportProcessor).drain();
    const failed = ExportJobSchema.parse(
      (await http('get', `/exports/${created.id}`, superadmin)).body,
    );
    expect(failed.status).toBe(ExportStatus.Failed);
    expect(failed.error_message).toContain('Выгружать нечего');
    const refused = await http(
      'post',
      `/exports/${created.id}/retry`,
      superadmin,
    ).expect(HttpStatus.CONFLICT);
    expect(errorOf(refused.body).code).toBe(ErrorCode.EXPORT_NOTHING_TO_EXPORT);
    await setStatus(approvedWave, MarketStatus.Approved);
    await http('post', `/exports/${created.id}/retry`, superadmin).expect(
      HttpStatus.ACCEPTED,
    );
  });
});
