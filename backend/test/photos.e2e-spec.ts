import { randomUUID } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import sharp from 'sharp';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { RowAvailability } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import { AppRowSchema } from '../src/modules/app-rows/dto/app-row.dto';
import { PhotoSchema } from '../src/modules/photos/dto/photo.dto';
import { PhotoLinks } from '../src/modules/photos/photo-links';
import { CollectionTicker } from '../src/modules/queue/collection-ticker.service';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import { APP_API, appRowsClient, operatorToken } from './utils/app-rows-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
} from './utils/create-db-test-app';

const IMAGE_WIDTH = 2400;
const IMAGE_HEIGHT = 1800;
const RED = { r: 200, g: 30, b: 30 };
const JPEG_MAGIC = [0xff, 0xd8, 0xff];
/** Дольше `photo_retention_months` (12 в сиде). */
const PAST_RETENTION_MS = 13 * 31 * 24 * 60 * MS_PER_MINUTE;

/** Тестовый снимок: большой JPEG, который сервер уменьшит. */
async function samplePhoto(): Promise<Buffer> {
  return sharp({
    create: {
      width: IMAGE_WIDTH,
      height: IMAGE_HEIGHT,
      channels: 3,
      background: RED,
    },
  })
    .jpeg()
    .toBuffer();
}

describe('Mini App: photos (BE-4.04/4.05, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let token: string;
  let image: Buffer;

  const upload = (fields: Record<string, string>, file: Buffer = image) => {
    let req = request(ctx.app.getHttpServer())
      .post(`${APP_API}/photos`)
      .set(HttpHeader.Authorization, `Bearer ${token}`)
      .attach('file', file, {
        filename: 'shelf.jpg',
        contentType: 'image/jpeg',
      });
    for (const [key, value] of Object.entries(fields)) {
      req = req.field(key, value);
    }
    return req;
  };

  const errorCode = (body: unknown) => ErrorResponseSchema.parse(body).code;
  let uploadedId = '';

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(new Date(CURRENT_WAVE_START.getTime() + 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    token = await operatorToken(ctx, fx.operators.a);
    image = await samplePhoto();
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('refuses to upload to a market I have not taken', async () => {
    const res = await upload({
      client_photo_id: randomUUID(),
      row_ids: fx.rows.milk,
    }).expect(HttpStatus.CONFLICT);
    expect(errorCode(res.body)).toBe(ErrorCode.TASK_NOT_LOCKED_BY_YOU);
  });

  it('uploads one shelf photo for two rows, dedups the retry, and shows it on the row', async () => {
    await request(ctx.app.getHttpServer())
      .post(`${APP_API}/tasks/${fx.task.id}/take`)
      .set(HttpHeader.Authorization, `Bearer ${token}`)
      .send({})
      .expect(HttpStatus.OK);

    const clientPhotoId = randomUUID();
    const rowIds = `${fx.rows.milk},${fx.rows.bread}`;
    const first = PhotoSchema.parse(
      (
        await upload({
          client_photo_id: clientPhotoId,
          row_ids: rowIds,
        }).expect(HttpStatus.OK)
      ).body,
    );
    expect(new Set(first.row_ids)).toEqual(
      new Set([fx.rows.milk, fx.rows.bread]),
    );
    expect(Math.max(first.width ?? 0, first.height ?? 0)).toBeLessThan(
      IMAGE_WIDTH,
    );

    const retry = PhotoSchema.parse(
      (
        await upload({
          client_photo_id: clientPhotoId,
          row_ids: rowIds,
        }).expect(HttpStatus.OK)
      ).body,
    );
    expect(retry.id).toBe(first.id);
    uploadedId = first.id;

    const row = AppRowSchema.parse(
      (
        await appRowsClient(ctx.app, token)
          .patch(fx.rows.milk, {
            version: 1,
            availability: RowAvailability.InStock,
            shelf_price: 14_500,
          })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(row.photos.map((photo) => photo.id)).toEqual([first.id]);

    const file = await request(ctx.app.getHttpServer())
      .get(row.photos[0]?.thumb_url ?? '')
      .expect(HttpStatus.OK);
    expect(file.headers['content-type']).toContain('image/jpeg');
    const body: unknown = file.body;
    expect(Buffer.isBuffer(body) ? [...body.subarray(0, 3)] : null).toEqual(
      JPEG_MAGIC,
    );

    const tampered = first.url.replace(/sig=[^&]+/, 'sig=deadbeef');
    const denied = await request(ctx.app.getHttpServer())
      .get(tampered)
      .expect(HttpStatus.FORBIDDEN);
    expect(errorCode(denied.body)).toBe(ErrorCode.PHOTO_LINK_INVALID);
  });

  it('rejects rows from two different markets and non-images', async () => {
    const mixed = await upload({
      client_photo_id: randomUUID(),
      row_ids: `${fx.rows.milk},${fx.freeTaskRowId}`,
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorCode(mixed.body)).toBe(ErrorCode.VALIDATION_FAILED);

    const notImage = await upload(
      { client_photo_id: randomUUID(), row_ids: fx.rows.milk },
      Buffer.from('definitely not a jpeg'),
    ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorCode(notImage.body)).toBe(ErrorCode.PHOTO_FILE_INVALID);
  });

  it('deletes files past the retention period: the link answers 410, the row loses the photo', async () => {
    ctx.clock.advance(PAST_RETENTION_MS);
    const tick = await ctx.app.get(CollectionTicker).run();
    expect(tick.photos).toEqual({ deleted: 1, failed: 0 });

    const fresh = ctx.app.get(PhotoLinks).urls(uploadedId);
    const gone = await request(ctx.app.getHttpServer())
      .get(fresh.url)
      .expect(HttpStatus.GONE);
    expect(errorCode(gone.body)).toBe(ErrorCode.GONE);

    const again = await ctx.app.get(CollectionTicker).run();
    expect(again.photos).toEqual({ deleted: 0, failed: 0 });
  });
});
