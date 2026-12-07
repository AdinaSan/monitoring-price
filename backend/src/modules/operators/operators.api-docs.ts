import { ApiErrorResponse } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { STATE_CONFLICT_EXAMPLE } from './dto/operators.examples';

/** 503: ссылку не из чего собрать — на сервере не задано имя бота (TELEGRAM_BOT_USERNAME). */
export const ApiBotLinkUnavailable = () =>
  ApiErrorResponse(ErrorCode.SERVICE_UNAVAILABLE, {
    description:
      'На сервере не задано имя бота (`TELEGRAM_BOT_USERNAME`), ссылку не собрать: `details.reason = telegram_bot_username_not_configured`. Ничего не сохраняется.',
    details: { reason: 'telegram_bot_username_not_configured' },
  });

/** 409: действие недоступно в текущем статусе оператора. */
export const ApiOperatorStateConflict = (description: string) =>
  ApiErrorResponse(ErrorCode.OPERATOR_STATE_CONFLICT, {
    description: `${description} \`details.status\` — текущий статус, \`details.allowed\` — допустимые.`,
    details: STATE_CONFLICT_EXAMPLE,
  });
