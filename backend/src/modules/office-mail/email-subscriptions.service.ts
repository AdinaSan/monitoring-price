import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { NotificationChannel } from '../../common/enums';
import { fieldError, validationFailed } from '../../common/errors/field-errors';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { userNotificationSubscriptions } from '../../database/schema';
import type { AdminPrincipal } from '../access/admin-principal';
import type {
  EmailSubscriptions,
  UpdateEmailSubscriptions,
} from './dto/email-subscriptions.dto';
import {
  OFFICE_EMAIL_EVENTS,
  OFFICE_EMAIL_PERMISSION,
  type OfficeEmailEvent,
} from './office-mail.constants';

/**
 * Личные подписки на письма («Мой профиль», BE-4.11): только письма, доступные по роли.
 * Нет записи — подписан. Изменение пишется в журнал аудита сотрудника (`self_service`).
 */
@Injectable()
export class EmailSubscriptionsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async get(admin: AdminPrincipal): Promise<EmailSubscriptions> {
    const rows = await this.db
      .select()
      .from(userNotificationSubscriptions)
      .where(
        and(
          eq(userNotificationSubscriptions.userId, admin.userId),
          eq(userNotificationSubscriptions.channel, NotificationChannel.Email),
        ),
      );
    const saved = new Map(rows.map((row) => [row.event, row.isEnabled]));
    return {
      items: this.available(admin).map((event) => ({
        event,
        is_enabled: saved.get(event) ?? true,
      })),
    };
  }

  async update(
    admin: AdminPrincipal,
    request: UpdateEmailSubscriptions,
    actor: ActorContext,
  ): Promise<EmailSubscriptions> {
    const allowed = new Set(this.available(admin));
    const denied = request.items.flatMap((item, index) =>
      allowed.has(item.event)
        ? []
        : [
            fieldError(
              `items.${String(index)}.event`,
              'not available for your role',
              'not_available',
            ),
          ],
    );
    if (denied.length > 0) throw validationFailed(denied);
    const before = new Map(
      (await this.get(admin)).items.map((item) => [
        item.event,
        item.is_enabled,
      ]),
    );
    const changed = request.items.filter(
      (item) => before.get(item.event) !== item.is_enabled,
    );
    if (changed.length === 0) return this.get(admin);
    const now = this.clock.now();
    await this.db.transaction(async (tx) => {
      for (const item of changed) {
        await tx
          .insert(userNotificationSubscriptions)
          .values({
            userId: admin.userId,
            event: item.event,
            channel: NotificationChannel.Email,
            isEnabled: item.is_enabled,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [
              userNotificationSubscriptions.userId,
              userNotificationSubscriptions.event,
              userNotificationSubscriptions.channel,
            ],
            set: { isEnabled: item.is_enabled, updatedAt: now },
          });
      }
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Users,
          entityId: admin.userId,
          action: AuditAction.Update,
          diff: {
            email_subscriptions: changed.map((item) => ({
              event: item.event,
              old: before.get(item.event),
              new: item.is_enabled,
            })),
            self_service: true,
          },
        },
        tx,
      );
    });
    return this.get(admin);
  }

  private available(admin: AdminPrincipal): OfficeEmailEvent[] {
    return OFFICE_EMAIL_EVENTS.filter((event) =>
      admin.permissions.has(OFFICE_EMAIL_PERMISSION[event]),
    );
  }
}
