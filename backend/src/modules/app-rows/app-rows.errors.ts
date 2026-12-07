import { applyDecorators } from '@nestjs/common';
import { ApiErrorResponse } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { APP_ROWS_IDS, APP_ROW_EXAMPLE } from './dto/app-rows.examples';

/**
 * Ошибки записи строк для Swagger. 409 с несколькими кодами Swagger объединяет в один ответ
 * с отдельным примером на каждый код.
 */
export function ApiRowWriteErrors(options: { conflicts?: boolean } = {}) {
  const decorators = [
    ApiErrorResponse(ErrorCode.TASK_NOT_LOCKED_BY_YOU, {
      details: { task_id: APP_ROWS_IDS.taskId },
      description:
        'Маркет не взят мной: не брал, освободил, блокировка истекла или у другого оператора. Mini App предлагает взять маркет снова.',
    }),
  ];
  if (options.conflicts === true) {
    decorators.push(
      ApiErrorResponse(ErrorCode.ROW_VERSION_CONFLICT, {
        details: { row: { ...APP_ROW_EXAMPLE, version: 4 } },
        description:
          '`version` устарела (строку изменили — другой запрос, офис). В `details.row` — актуальная `AppRow`.',
      }),
      ApiErrorResponse(ErrorCode.ROW_LOCKED_BY_OFFICE, {
        details: { row_id: APP_ROWS_IDS.rowId },
        description:
          'Строка «Проверено офисом» — оператор её не меняет (ТЗ §7, правило 3).',
      }),
    );
  }
  return applyDecorators(...decorators);
}
