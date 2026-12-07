import { z } from 'zod';
import { InitDataRejection } from '../telegram-init-data';

export const OperatorContactSchema = z
  .object({
    name: z.string().meta({
      description: 'Менеджер региона оператора, если его нет — суперадмин.',
      example: 'Малика Турсунова',
    }),
    phone: z.string().nullable().meta({
      description: 'Телефон в E.164; `null` — не указан.',
      example: '+998901234567',
    }),
  })
  .meta({
    id: 'OperatorContact',
    description: 'К кому оператору обратиться, если доступ отключён.',
  });

export type OperatorContact = z.infer<typeof OperatorContactSchema>;

/** Примеры `details` ошибок Mini App для Swagger. */
export const APP_ERROR_EXAMPLES = {
  initDataInvalid: { reason: InitDataRejection.Signature },
  revoked: { contact: { name: 'Малика Турсунова', phone: '+998901234567' } },
} as const;
