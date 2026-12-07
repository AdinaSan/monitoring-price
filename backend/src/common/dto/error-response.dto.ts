import { z } from 'zod';
import { ErrorCode } from '../errors/error-code.enum';
import { ERROR_MESSAGES_EN } from '../errors/messages/en';
import { ERROR_MESSAGES_RU } from '../errors/messages/ru';
import { ERROR_MESSAGES_UZ } from '../errors/messages/uz';

export const ValidationFieldErrorSchema = z
  .object({
    path: z.string().meta({
      description:
        'Путь к полю через точку: `price`, `items.0.qty`. Пустая строка — ошибка относится ко всему объекту.',
      example: 'items.0.shelf_price',
    }),
    code: z.string().meta({
      description:
        'Машиночитаемая причина (коды zod): `invalid_type`, `too_small`, `too_big`, `invalid_format`, `invalid_value`, `unrecognized_keys`, `custom`. По нему фронтенд выбирает перевод.',
      example: 'too_small',
    }),
    message: z.string().meta({
      description: 'Техническое описание причины на английском (для отладки).',
      example: 'Too small: expected number to be >0',
    }),
  })
  .meta({
    id: 'ValidationFieldError',
    description: 'Ошибка проверки одного поля.',
  });

export const ValidationErrorDetailsSchema = z
  .object({
    fields: z.array(ValidationFieldErrorSchema).meta({
      description: 'Список ошибок по полям, в порядке обнаружения.',
    }),
  })
  .meta({
    id: 'ValidationErrorDetails',
    description: '`details` для кода `VALIDATION_FAILED` (HTTP 422).',
  });

export const ErrorResponseSchema = z
  .object({
    code: z.enum(ErrorCode).meta({
      description:
        'Машиночитаемый код ошибки. Фронтенд ветвится по нему, а не по тексту и не только по HTTP-статусу.',
      example: ErrorCode.VALIDATION_FAILED,
    }),
    message_ru: z.string().meta({
      description: 'Сообщение для пользователя на русском.',
      example: ERROR_MESSAGES_RU.VALIDATION_FAILED,
    }),
    message_uz: z.string().meta({
      description: 'Сообщение для пользователя на узбекском (латиница).',
      example: ERROR_MESSAGES_UZ.VALIDATION_FAILED,
    }),
    message_en: z.string().meta({
      description: 'Сообщение для пользователя на английском.',
      example: ERROR_MESSAGES_EN.VALIDATION_FAILED,
    }),
    details: z
      .union([ValidationErrorDetailsSchema, z.record(z.string(), z.unknown())])
      .nullable()
      .meta({
        description:
          'Дополнительные данные об ошибке или `null`. Для `VALIDATION_FAILED` — `ValidationErrorDetails`; для конфликтов — сведения о конфликте; для `SERVICE_UNAVAILABLE` на health — результат проверок. Для 500 всегда `null` (стек не раскрывается).',
        example: null,
      }),
  })
  .meta({
    id: 'ErrorResponse',
    description:
      'Единый формат ошибки API. Идентификатор запроса для обращения в поддержку — в заголовке ответа `X-Request-Id`.',
  });

export type ValidationFieldError = z.infer<typeof ValidationFieldErrorSchema>;
export type ValidationErrorDetails = z.infer<
  typeof ValidationErrorDetailsSchema
>;
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
export type ErrorDetails = ErrorResponse['details'];
