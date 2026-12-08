import { z } from 'zod';
import { LOGIN_LIMITS } from '../../../common/constants/auth.constants';
import { LOGIN_PATTERN, USER_LIMITS } from '../users.constants';

/** Общие поля тела запросов создания и изменения сотрудника. */

export const FullNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(USER_LIMITS.FULL_NAME_MAX_LENGTH)
  .meta({
    description: `ФИО, до ${USER_LIMITS.FULL_NAME_MAX_LENGTH} символов.`,
    example: 'Малика Турсунова',
  });

export const EmailSchema = z
  .email()
  .max(USER_LIMITS.EMAIL_MAX_LENGTH)
  .transform((value) => value.toLowerCase())
  .meta({
    description:
      'Рабочая почта: письма системы и контакт. Уникальна среди сотрудников, без учёта регистра.',
    example: 'm.tursunova@korzinka.uz',
  });

export const LoginSchema = z
  .string()
  .trim()
  .transform((value) => value.toLowerCase())
  .pipe(
    z
      .string()
      .min(LOGIN_LIMITS.LOGIN_MIN_LENGTH)
      .max(LOGIN_LIMITS.LOGIN_MAX_LENGTH)
      .regex(LOGIN_PATTERN),
  )
  .meta({
    description: `Логин для входа, ${LOGIN_LIMITS.LOGIN_MIN_LENGTH}–${LOGIN_LIMITS.LOGIN_MAX_LENGTH} символов: латиница, цифры, \`. _ - @\`; приводится к нижнему регистру. Уникален. Можно использовать почту.`,
    example: 'm.tursunova',
  });

export const RegionIdsSchema = z
  .array(z.uuid())
  .max(USER_LIMITS.REGIONS_MAX)
  .transform((ids) => [...new Set(ids)])
  .meta({
    description:
      'Регионы сотрудника (id из `GET /admin/regions`). Для менеджера и утверждающего — минимум один, если не включено `all_regions`; при `all_regions: true` и для суперадмина игнорируется (все регионы).',
    example: ['0194a1b2-0000-7000-8000-000000000001'],
  });

export const NewPasswordSchema = z
  .string()
  .max(LOGIN_LIMITS.PASSWORD_MAX_LENGTH)
  .meta({
    description:
      'Пароль, который сообщит сотруднику суперадмин. Политика: не короче `password_min_length` (12) и не совпадает с логином — иначе 422 `PASSWORD_POLICY_VIOLATION`. Хранится только хеш argon2id.',
    example: 'Korzinka-2026-start',
  });

export const AllRegionsSchema = z.boolean().meta({
  description:
    '«Все регионы» для менеджера или утверждающего: доступ ко всем действующим регионам, в том числе к добавленным позже; `region_ids` тогда не нужен. Суперадмину не нужен (у него и так все регионы, флаг игнорируется).',
  example: false,
});
