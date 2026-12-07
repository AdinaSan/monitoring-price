import { z } from 'zod';

/** Причина 403 `AUTH_ACCESS_DENIED`. */
export enum AccessDeniedReason {
  /** Учётная запись отключена офисом. */
  Disabled = 'disabled',
  /** У пользователя нет офисной роли (например, оператор). */
  NoRole = 'no_role',
}

export const SuperadminContactSchema = z
  .object({
    name: z
      .string()
      .meta({ description: 'Имя суперадмина.', example: 'Азиз Каримов' }),
    email: z.string().meta({
      description: 'Почта суперадмина.',
      example: 'a.karimov@korzinka.uz',
    }),
    phone: z.string().nullable().meta({
      description: 'Телефон в E.164; `null` — не указан.',
      example: '+998901234567',
    }),
  })
  .meta({
    id: 'SuperadminContact',
    description: 'К кому обратиться за доступом.',
  });

export type SuperadminContact = z.infer<typeof SuperadminContactSchema>;

export interface InvalidCredentialsDetails {
  [key: string]: unknown;
  /** Сколько неудачных попыток осталось до блокировки. */
  attempts_left: number;
}

export interface LockedDetails {
  [key: string]: unknown;
  /** Когда снимется блокировка, ISO 8601. */
  locked_until: string;
  /** Через сколько секунд можно повторить (как в заголовке Retry-After). */
  retry_after_seconds: number;
}

export interface AccessDeniedDetails {
  [key: string]: unknown;
  reason: AccessDeniedReason;
  contact: SuperadminContact;
}
