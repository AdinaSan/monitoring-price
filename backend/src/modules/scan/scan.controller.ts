import { Body, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { ApiErrorResponse } from '../../common/decorators/api-error-responses.decorator';
import { AppController } from '../../common/decorators/app-controller.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import { CurrentOperator } from '../app-auth/app-principal';
import type { AuthenticatedOperator } from '../app-auth/app-sessions.service';
import {
  EanParamSchema,
  type LinkAnalogRequest,
  LinkAnalogRequestSchema,
  type LinkAnalogResponse,
  LinkAnalogResponseSchema,
  SCAN_EAN_EXAMPLE,
  SCAN_IDS,
  type ScanResult,
  ScanResultSchema,
  TaskIdParamSchema,
} from './dto/scan.dto';
import { ScanFieldError, ScanResultKind } from './scan.constants';
import { SCAN_DOCS } from './scan.docs';
import { ScanService } from './scan.service';

const EAN_INVALID_DETAILS = {
  fields: [
    {
      path: 'ean',
      code: ScanFieldError.EanInvalid,
      message: ScanFieldError.EanInvalid,
    },
  ],
};

@AppController('tasks', ApiTag.AppScan)
export class ScanController {
  constructor(private readonly scans: ScanService) {}

  @Get(':task_id/scan/:ean')
  @ApiOperation({
    summary: 'Найти штрихкод в задании',
    description: SCAN_DOCS.scan,
  })
  @ApiOkResponse({
    description:
      'Итог поиска. Примеры: `analog` — код ранее привязан; `in_basket` и `not_found`: `{ "result": "in_basket", "ean": "4780000000403", "row_id": "…", "analog": null }`, `{ "result": "not_found", "ean": "4780012345677", "row_id": null, "analog": null }`.',
    standardSchema: ScanResultSchema,
    example: {
      result: ScanResultKind.Analog,
      ean: SCAN_EAN_EXAMPLE,
      row_id: SCAN_IDS.rowId,
      analog: {
        brand: 'Devzira Gold',
        description: null,
        pack_qty: 900,
        pack_unit: 'g',
      },
    },
  })
  @ApiErrorResponse(ErrorCode.NOT_FOUND)
  @ApiErrorResponse(ErrorCode.VALIDATION_FAILED, {
    details: EAN_INVALID_DETAILS,
    description:
      'Неверный штрихкод: не 8/13 цифр или неверная контрольная цифра (`ean_invalid`).',
  })
  scan(
    @Param('task_id', { schema: TaskIdParamSchema }) taskId: string,
    @Param('ean', { schema: EanParamSchema }) ean: string,
    @CurrentOperator() operator: AuthenticatedOperator,
  ): Promise<ScanResult> {
    return this.scans.scan(operator.operatorId, taskId, ean);
  }

  @Post(':task_id/scan/:ean/analog')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Привязать штрихкод как аналог',
    description: SCAN_DOCS.linkAnalog,
  })
  @ApiOkResponse({
    description: 'Штрихкод привязан к SKU выбранной строки.',
    standardSchema: LinkAnalogResponseSchema,
    example: { row_id: SCAN_IDS.rowId },
  })
  @ApiErrorResponse(ErrorCode.NOT_FOUND)
  @ApiErrorResponse(ErrorCode.TASK_NOT_LOCKED_BY_YOU, {
    details: { task_id: SCAN_IDS.taskId },
    description:
      'Маркет не взят мной: не брал, освободил, блокировка истекла или у другого оператора. Mini App ведёт на экран «Блокировка истекла».',
  })
  @ApiErrorResponse(ErrorCode.VALIDATION_FAILED, {
    details: {
      fields: [
        {
          path: 'row_id',
          code: ScanFieldError.RowNotInTask,
          message: ScanFieldError.RowNotInTask,
        },
      ],
    },
    description:
      'Поля: `ean` / `ean_invalid` — неверный штрихкод; `row_id` / `row_not_in_task` — строки нет в этом задании; `ean` / `ean_in_basket` — штрихкод принадлежит SKU корзины.',
  })
  linkAnalog(
    @Param('task_id', { schema: TaskIdParamSchema }) taskId: string,
    @Param('ean', { schema: EanParamSchema }) ean: string,
    @Body({ schema: LinkAnalogRequestSchema }) body: LinkAnalogRequest,
    @CurrentOperator() operator: AuthenticatedOperator,
  ): Promise<LinkAnalogResponse> {
    return this.scans.linkAnalog(operator.operatorId, taskId, ean, body.row_id);
  }
}
