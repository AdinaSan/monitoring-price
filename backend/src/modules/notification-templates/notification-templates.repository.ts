import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import type { NotificationChannel } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { notificationTemplates } from '../../database/schema';

export type TemplateRecord = typeof notificationTemplates.$inferSelect;
export type TemplateOverride = Pick<
  TemplateRecord,
  | 'isEnabled'
  | 'subjectRu'
  | 'subjectUz'
  | 'subjectEn'
  | 'bodyRu'
  | 'bodyUz'
  | 'bodyEn'
  | 'buttonRu'
  | 'buttonUz'
  | 'buttonEn'
>;

/** Правки офиса к шаблонам уведомлений (BE-4.09). */
@Injectable()
export class NotificationTemplatesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  list(channel: NotificationChannel): Promise<TemplateRecord[]> {
    return this.db
      .select()
      .from(notificationTemplates)
      .where(eq(notificationTemplates.channel, channel));
  }

  async find(
    key: Pick<TemplateRecord, 'event' | 'channel'>,
    executor: DbExecutor = this.db,
  ): Promise<TemplateRecord | undefined> {
    const [row] = await executor
      .select()
      .from(notificationTemplates)
      .where(
        and(
          eq(notificationTemplates.event, key.event),
          eq(notificationTemplates.channel, key.channel),
        ),
      );
    return row;
  }

  async save(
    tx: DbExecutor,
    key: Pick<TemplateRecord, 'event' | 'channel'>,
    values: TemplateOverride,
    actor: { actorId: string; now: Date },
  ): Promise<TemplateRecord> {
    const { actorId, now } = actor;
    const [row] = await tx
      .insert(notificationTemplates)
      .values({ ...key, ...values, updatedBy: actorId, updatedAt: now })
      .onConflictDoUpdate({
        target: [notificationTemplates.event, notificationTemplates.channel],
        set: { ...values, updatedBy: actorId, updatedAt: now },
      })
      .returning();
    if (row === undefined) {
      throw new Error(`Template ${key.channel}/${key.event} was not saved`);
    }
    return row;
  }
}
