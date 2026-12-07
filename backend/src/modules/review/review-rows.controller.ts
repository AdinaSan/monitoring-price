import { Body, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import type { AdminPrincipal } from '../access/admin-principal';
import { CurrentAdmin } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import { RowIdParamSchema } from '../row-history/dto/row-history.dto';
import {
  type AcceptRow,
  AcceptRowSchema,
  type BulkAccept,
  type BulkAcceptResult,
  BulkAcceptResultSchema,
  BulkAcceptSchema,
  type ReturnRow,
  ReturnRowSchema,
  type ReviewRowState,
  ReviewRowStateSchema,
  type ThanksRow,
  ThanksRowSchema,
} from './dto/review-actions.dto';
import { MarketReviewService } from './market-review.service';
import { REVIEW_DOCS } from './review.docs';
import { type Reviewer, RowReviewService } from './row-review.service';

const ROW_OK = {
  description: 'Строка после действия.',
  standardSchema: ReviewRowStateSchema,
};

function reviewer(admin: AdminPrincipal): Reviewer {
  return { actorId: admin.userId, scope: admin.regionScope };
}

/** Действия офиса со строками (ТЗ §10: `/rows/{id}/accept`, `/return`, `/thanks`, `/rows/accept-bulk`). */
@AdminController('rows', ApiTag.AdminReview)
@RequirePermissions(Permission.ReviewEdit)
export class ReviewRowsController {
  constructor(
    private readonly rows: RowReviewService,
    private readonly markets: MarketReviewService,
  ) {}

  @Post('accept-bulk')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Принять выбранные',
    description: REVIEW_DOCS.acceptBulk,
  })
  @ApiOkResponse({
    description: 'Итог по строкам.',
    standardSchema: BulkAcceptResultSchema,
  })
  @ApiStandardErrors()
  acceptBulk(
    @Body({ schema: BulkAcceptSchema }) body: BulkAccept,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<BulkAcceptResult> {
    return this.markets.acceptBulk(body, reviewer(admin));
  }

  @Post(':id/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Принять строку', description: REVIEW_DOCS.accept })
  @ApiOkResponse(ROW_OK)
  @ApiStandardErrors(
    ErrorCode.NOT_FOUND,
    ErrorCode.ROW_VERSION_CONFLICT,
    ErrorCode.CONFLICT,
  )
  accept(
    @Param('id', { schema: RowIdParamSchema }) id: string,
    @Body({ schema: AcceptRowSchema }) body: AcceptRow,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<ReviewRowState> {
    return this.rows.accept(id, body, reviewer(admin));
  }

  @Post(':id/return')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Вернуть на доработку',
    description: REVIEW_DOCS.return,
  })
  @ApiOkResponse(ROW_OK)
  @ApiStandardErrors(
    ErrorCode.NOT_FOUND,
    ErrorCode.ROW_VERSION_CONFLICT,
    ErrorCode.CONFLICT,
  )
  return(
    @Param('id', { schema: RowIdParamSchema }) id: string,
    @Body({ schema: ReturnRowSchema }) body: ReturnRow,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<ReviewRowState> {
    return this.rows.return(id, body, reviewer(admin));
  }

  @Post(':id/thanks')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '«Спасибо» оператору',
    description: REVIEW_DOCS.thanks,
  })
  @ApiOkResponse(ROW_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.CONFLICT)
  thanks(
    @Param('id', { schema: RowIdParamSchema }) id: string,
    @Body({ schema: ThanksRowSchema }) body: ThanksRow,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<ReviewRowState> {
    return this.rows.thanks(id, body, reviewer(admin));
  }
}
