import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { NotificationEvent } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { auditLog } from '../src/database/schema';
import { AuditEntity } from '../src/modules/audit/audit.enums';
import {
  BotTemplatesSchema,
  NotificationTemplateListSchema,
  NotificationTemplateSchema,
} from '../src/modules/notification-templates/dto/notification-template.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { requiredEnv } from './utils/operator-access';

const PATH = '/api/v1/admin/notification-templates';
const BOT_PATH = '/api/v1/internal/bot/notification-templates';
const REWORK = `${PATH}/telegram/${NotificationEvent.RowReturned}`;
const NEW_BODY = {
  ru: 'Нужно поправить {{rows}} в «{{store}}».\n{{details}}',
  uz: '«{{store}}»da {{rows}} tuzatish kerak.\n{{details}}',
  en: 'Please fix {{rows}} in “{{store}}”.\n{{details}}',
};

describe('Notification templates (BE-4.09, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let manager: string;
  const http = () => request(ctx.app.getHttpServer());
  const patch = (path: string, body: object) =>
    http()
      .patch(path)
      .set(HttpHeader.Cookie, superadmin)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .send(body);
  const fields = (body: unknown) => ErrorResponseSchema.parse(body).details;
  const bot = async () =>
    BotTemplatesSchema.parse(
      (
        await http()
          .get(BOT_PATH)
          .set(HttpHeader.InternalToken, requiredEnv('INTERNAL_API_TOKEN'))
          .expect(HttpStatus.OK)
      ).body,
    );

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('lists the Telegram templates from the mockup; a manager has no access', async () => {
    const { items } = NotificationTemplateListSchema.parse(
      (
        await http()
          .get(PATH)
          .set(HttpHeader.Cookie, superadmin)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(items.map((item) => item.event)).toEqual([
      NotificationEvent.Invite,
      NotificationEvent.NewTask,
      NotificationEvent.LockExpiryReminder,
      NotificationEvent.CollectionSummary,
      NotificationEvent.CollectionAutoFinished,
      NotificationEvent.ThanksDigest,
      NotificationEvent.RowReturned,
    ]);
    expect(items.every((item) => item.is_enabled && !item.is_customized)).toBe(
      true,
    );
    await http()
      .get(PATH)
      .set(HttpHeader.Cookie, manager)
      .expect(HttpStatus.FORBIDDEN);
  });

  it('edits text and toggle, writes the audit log, the bot sees the change', async () => {
    const before = await bot();
    const updated = NotificationTemplateSchema.parse(
      (
        await patch(REWORK, { body: NEW_BODY, is_enabled: false }).expect(
          HttpStatus.OK,
        )
      ).body,
    );
    expect(updated).toMatchObject({
      is_enabled: false,
      is_customized: true,
      body: NEW_BODY,
    });

    const after = await bot();
    expect(after.version).not.toBe(before.version);
    expect(
      after.items.find((item) => item.event === NotificationEvent.RowReturned),
    ).toMatchObject({
      is_enabled: false,
      body: NEW_BODY,
    });
    const audit = await ctx.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.entity, AuditEntity.NotificationTemplates));
    expect(audit).toHaveLength(1);
  });

  it('rejects unknown variables, a button on a button-less event and turning off the invite', async () => {
    const unknown = await patch(REWORK, {
      body: { ...NEW_BODY, uz: 'Salom, {{name}}' },
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(fields(unknown.body)).toMatchObject({
      fields: [{ path: 'body.uz', code: 'unknown_variable' }],
    });

    const noButton = await patch(
      `${PATH}/telegram/${NotificationEvent.ThanksDigest}`,
      {
        button: { ru: 'Ок', uz: 'Ok', en: 'Ok' },
      },
    ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(fields(noButton.body)).toMatchObject({
      fields: [{ path: 'button', code: 'no_button' }],
    });

    const invite = await patch(`${PATH}/telegram/${NotificationEvent.Invite}`, {
      is_enabled: false,
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(ErrorResponseSchema.parse(invite.body).code).toBe(
      ErrorCode.VALIDATION_FAILED,
    );
  });

  it('reset restores the default texts and keeps the toggle', async () => {
    const reset = NotificationTemplateSchema.parse(
      (
        await http()
          .post(`${REWORK}/reset`)
          .set(HttpHeader.Cookie, superadmin)
          .set(HttpHeader.Origin, ADMIN_ORIGIN)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(reset).toMatchObject({ is_enabled: false, is_customized: false });
    expect(reset.body.ru).toContain('Вернули на доработку');
  });

  it('email templates have a subject; a subject on a Telegram message is rejected', async () => {
    const { items } = NotificationTemplateListSchema.parse(
      (
        await http()
          .get(`${PATH}?channel=email`)
          .set(HttpHeader.Cookie, superadmin)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(items.map((item) => item.event)).toEqual([
      NotificationEvent.RowsPendingReview,
      NotificationEvent.WaveCollected,
      NotificationEvent.ExportReady,
      NotificationEvent.OperatorLoginDenied,
    ]);
    expect(
      items.every((item) => item.subject !== null && item.button === null),
    ).toBe(true);

    const subject = { ru: 'Тема', uz: 'Mavzu', en: 'Subject' };
    const telegram = await patch(REWORK, { subject }).expect(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
    expect(fields(telegram.body)).toMatchObject({
      fields: [{ path: 'subject', code: 'no_subject' }],
    });
    await patch(`${PATH}/email/${NotificationEvent.WaveCollected}`, {
      subject,
    }).expect(HttpStatus.OK);
  });
});
