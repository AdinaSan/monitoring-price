import { z } from 'zod';
import { NotificationEvent } from '../../../common/enums';
import { OFFICE_EMAIL_EVENTS } from '../office-mail.constants';

const OfficeEmailEventSchema = z.enum(OFFICE_EMAIL_EVENTS).meta({
  description:
    'Письмо: `rows_pending_review` — сводка «ждут проверки» утром; `wave_collected` — волна в регионе собрана; `export_ready` — выгрузка готова; `operator_login_denied` — оператору отказано во входе.',
  example: NotificationEvent.RowsPendingReview,
});

export const EmailSubscriptionSchema = z
  .object({
    event: OfficeEmailEventSchema,
    is_enabled: z.boolean().meta({
      description: 'Получать это письмо. По умолчанию — да.',
      example: true,
    }),
  })
  .meta({ id: 'EmailSubscription' });

export const EmailSubscriptionsSchema = z
  .object({
    items: z.array(EmailSubscriptionSchema).meta({
      description:
        'Письма, которые сотрудник может получать по своей роли, и подписан ли он.',
    }),
  })
  .meta({ id: 'EmailSubscriptions' });

export type EmailSubscriptions = z.infer<typeof EmailSubscriptionsSchema>;

export const UpdateEmailSubscriptionsSchema = z
  .object({
    items: z
      .array(EmailSubscriptionSchema)
      .min(1)
      .meta({ description: 'Изменяемые подписки; остальные не меняются.' }),
  })
  .meta({ id: 'UpdateEmailSubscriptions' });

export type UpdateEmailSubscriptions = z.infer<
  typeof UpdateEmailSubscriptionsSchema
>;
