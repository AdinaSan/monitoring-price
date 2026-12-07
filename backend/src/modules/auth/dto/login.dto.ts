import { z } from 'zod';
import { LOGIN_LIMITS } from '../../../common/constants/auth.constants';

export const LoginRequestSchema = z
  .object({
    login: z
      .string()
      .trim()
      .min(LOGIN_LIMITS.LOGIN_MIN_LENGTH)
      .max(LOGIN_LIMITS.LOGIN_MAX_LENGTH)
      .transform((value) => value.toLowerCase())
      .meta({
        description: `Логин сотрудника (или e-mail, если суперадмин завёл логин почтой), ${LOGIN_LIMITS.LOGIN_MIN_LENGTH}–${LOGIN_LIMITS.LOGIN_MAX_LENGTH} символов, без учёта регистра и пробелов по краям.`,
        example: 'd.yusupova',
      }),
    password: z
      .string()
      .min(LOGIN_LIMITS.PASSWORD_MIN_LENGTH)
      .max(LOGIN_LIMITS.PASSWORD_MAX_LENGTH)
      .meta({
        description: `Пароль, ${LOGIN_LIMITS.PASSWORD_MIN_LENGTH}–${LOGIN_LIMITS.PASSWORD_MAX_LENGTH} символов. Нигде не хранится и не пишется в логи.`,
        example: 'correct-horse-battery',
      }),
    remember: z.boolean().default(false).meta({
      description:
        '«Запомнить меня»: `true` — cookie на admin_session_remember_ttl_days (30 дней), `false` — сессионная cookie и admin_session_ttl_hours (12 ч) бездействия.',
      example: true,
    }),
  })
  .meta({
    id: 'AdminLoginRequest',
    description: 'Вход в админку по логину и паролю.',
  });

export type LoginRequest = z.infer<typeof LoginRequestSchema>;
