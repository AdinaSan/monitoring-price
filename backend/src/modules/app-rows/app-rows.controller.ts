import { Body, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AppController } from '../../common/decorators/app-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ApiIdempotencyKey } from '../../common/decorators/api-idempotency-key.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { IdempotencyKey } from '../../common/idempotency/idempotency-key.decorator';
import { ApiTag } from '../../common/swagger/api-tags';
import { CurrentOperator } from '../app-auth/app-principal';
import type { AuthenticatedOperator } from '../app-auth/app-sessions.service';
import { APP_ROWS_DOCS } from './app-rows.docs';
import { ApiRowWriteErrors } from './app-rows.errors';
import { type AppRow, AppRowSchema } from './dto/app-row.dto';
import { APP_ROWS_IDS, APP_ROW_EXAMPLE } from './dto/app-rows.examples';
import {
  ActualSkipReason,
  type MarkActualRequest,
  MarkActualRequestSchema,
  type MarkActualResult,
  MarkActualResultSchema,
} from './dto/mark-actual.dto';
import {
  RowIdParamSchema,
  type UpdateRowRequest,
  UpdateRowRequestSchema,
} from './dto/update-row.dto';
import { RowsActualService } from './services/rows-actual.service';
import { RowUpdateService } from './services/row-update.service';

@AppController('rows', ApiTag.AppRows)
export class AppRowsController {
  constructor(
    private readonly updates: RowUpdateService,
    private readonly actual: RowsActualService,
  ) {}

  @Post('actual')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Отметить «Актуально»',
    description: APP_ROWS_DOCS.actual,
  })
  @ApiIdempotencyKey()
  @ApiOkResponse({
    description: 'Отмеченные и пропущенные строки.',
    standardSchema: MarkActualResultSchema,
    example: {
      updated: [{ id: APP_ROWS_IDS.rowId, status: 'actual', version: 4 }],
      skipped: [
        { id: APP_ROWS_IDS.skuId, reason: ActualSkipReason.NoPreviousPrice },
      ],
    },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  @ApiRowWriteErrors()
  markActual(
    @Body({ schema: MarkActualRequestSchema }) body: MarkActualRequest,
    @IdempotencyKey() key: string,
    @CurrentOperator() operator: AuthenticatedOperator,
  ): Promise<MarkActualResult> {
    return this.actual.markActual(operator.operatorId, body, key);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Сохранить строку',
    description: APP_ROWS_DOCS.update,
  })
  @ApiIdempotencyKey()
  @ApiOkResponse({
    description: 'Обновлённая строка: `entered` или `attention`.',
    standardSchema: AppRowSchema,
    example: APP_ROW_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  @ApiRowWriteErrors({ conflicts: true })
  update(
    @Param('id', { schema: RowIdParamSchema }) id: string,
    @Body({ schema: UpdateRowRequestSchema }) body: UpdateRowRequest,
    @IdempotencyKey() key: string,
    @CurrentOperator() operator: AuthenticatedOperator,
  ): Promise<AppRow> {
    return this.updates.update(operator.operatorId, id, body, key);
  }
}
