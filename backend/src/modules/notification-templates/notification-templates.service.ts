import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  NotificationChannel,
  type NotificationEvent,
} from '../../common/enums';
import type { DbExecutor } from '../../database/database.types';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { validationFailed } from '../../common/errors/field-errors';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { type TemplateDefault, templateDefaults } from './defaults';
import type {
  BotTemplates,
  NotificationTemplate,
  TemplateKey,
  UpdateNotificationTemplate,
} from './dto/notification-template.dto';
import { NotificationTemplatesRepository } from './notification-templates.repository';
import { updateErrors } from './template-rules';
import {
  overrideOf,
  type TemplateEditable,
  templateView,
} from './template-view';

/** Длина отпечатка набора шаблонов для бота (hex). */
const VERSION_LENGTH = 16;

/**
 * Шаблоны уведомлений (BE-4.09; «Настройки → Телеграм-бот»): тексты по умолчанию из кода,
 * правки офиса — в БД. Изменение и сброс пишутся в журнал аудита. Бот забирает действующие
 * шаблоны через внутренний API и сам подставляет переменные (BOT-4.05).
 */
@Injectable()
export class NotificationTemplatesService {
  constructor(
    private readonly repository: NotificationTemplatesRepository,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(channel: NotificationChannel): Promise<NotificationTemplate[]> {
    const rows = new Map(
      (await this.repository.list(channel)).map((row) => [row.event, row]),
    );
    return templateDefaults(channel).map((def) =>
      templateView(def, channel, rows.get(def.event)),
    );
  }

  /** Действующий шаблон события; null — у канала нет такого события. */
  async template(
    channel: NotificationChannel,
    event: NotificationEvent,
    executor?: DbExecutor,
  ): Promise<NotificationTemplate | null> {
    const def = templateDefaults(channel).find((item) => item.event === event);
    if (def === undefined) return null;
    const row = await this.repository.find({ channel, event }, executor);
    return templateView(def, channel, row);
  }

  async update(
    key: TemplateKey,
    request: UpdateNotificationTemplate,
    actor: ActorContext,
  ): Promise<NotificationTemplate> {
    const def = this.defaultOf(key);
    const errors = updateErrors(def, request);
    if (errors.length > 0) throw validationFailed(errors);
    return this.save(key, def, actor, (current) => ({
      is_enabled: request.is_enabled ?? current.is_enabled,
      subject: request.subject ?? current.subject,
      body: request.body ?? current.body,
      button: request.button ?? current.button,
    }));
  }

  /** Вернуть тексты по умолчанию; включённость не меняется. */
  reset(key: TemplateKey, actor: ActorContext): Promise<NotificationTemplate> {
    const def = this.defaultOf(key);
    return this.save(key, def, actor, (current) => ({
      is_enabled: current.is_enabled,
      subject: def.subject,
      body: def.body,
      button: def.button,
    }));
  }

  async forBot(): Promise<BotTemplates> {
    const items = (await this.list(NotificationChannel.Telegram)).map(
      ({ event, is_enabled, variables, body, button }) => ({
        event,
        is_enabled,
        variables,
        body,
        button,
      }),
    );
    const version = createHash('sha256')
      .update(JSON.stringify(items))
      .digest('hex')
      .slice(0, VERSION_LENGTH);
    return { version, items };
  }

  private async save(
    key: TemplateKey,
    def: TemplateDefault,
    actor: ActorContext,
    next: (current: NotificationTemplate) => TemplateEditable,
  ): Promise<NotificationTemplate> {
    return this.repository.transaction(async (tx) => {
      const row = await this.repository.find(key, tx);
      const before = templateView(def, key.channel, row);
      const after = next(before);
      const diff = changedFields(before, after);
      if (Object.keys(diff).length === 0) return before;
      const saved = await this.repository.save(
        tx,
        key,
        overrideOf(def, after),
        {
          actorId: actor.actorId,
          now: this.clock.now(),
        },
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.NotificationTemplates,
          entityId: saved.id,
          action: AuditAction.Update,
          diff,
        },
        tx,
      );
      return templateView(def, key.channel, saved);
    });
  }

  private defaultOf(key: TemplateKey): TemplateDefault {
    const def = templateDefaults(key.channel).find(
      (item) => item.event === key.event,
    );
    if (def === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    return def;
  }
}

function changedFields(
  before: TemplateEditable,
  after: TemplateEditable,
): Record<string, { old: unknown; new: unknown }> {
  const diff: Record<string, { old: unknown; new: unknown }> = {};
  for (const field of ['is_enabled', 'subject', 'body', 'button'] as const) {
    if (JSON.stringify(before[field]) !== JSON.stringify(after[field])) {
      diff[field] = { old: before[field], new: after[field] };
    }
  }
  return diff;
}
