import {
  Body,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { UserRole } from '../../common/enums';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import type { AdminPrincipal } from '../access/admin-principal';
import { CurrentAdmin } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import { TaskIdSchema } from '../locks/admin-locks.controller';
import {
  type TaskVersionRequest,
  TaskVersionSchema,
} from './dto/review-actions.dto';
import {
  type ReviewRow,
  ReviewRowListSchema,
  type ReviewRowsQuery,
  ReviewRowsQuerySchema,
  type ReviewStore,
  ReviewStoreListSchema,
  type ReviewStoresQuery,
  ReviewStoresQuerySchema,
} from './dto/review-views.dto';
import { MarketReviewService } from './market-review.service';
import { REVIEW_DOCS } from './review.docs';
import { ReviewQueriesService } from './review-queries.service';

/** Маркеты в проверке: список, строки, передача на утверждение, утверждение. */
@AdminController('review/stores', ApiTag.AdminReview)
export class ReviewStoresController {
  constructor(
    private readonly queries: ReviewQueriesService,
    private readonly markets: MarketReviewService,
  ) {}

  @Get()
  @RequirePermissions(Permission.ReviewView)
  @ApiOperation({
    summary: 'Маркеты в проверке',
    description: REVIEW_DOCS.stores,
  })
  @ApiOkResponse({
    description: 'Маркеты волны.',
    standardSchema: ReviewStoreListSchema,
  })
  @ApiStandardErrors()
  async list(
    @Query({ schema: ReviewStoresQuerySchema }) query: ReviewStoresQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<{ items: ReviewStore[] }> {
    return {
      items: await this.queries.stores(query, {
        actorId: admin.userId,
        scope: admin.regionScope,
        fourEyesExempt: admin.role === UserRole.Super,
      }),
    };
  }

  @Get(':id/rows')
  @RequirePermissions(Permission.ReviewView)
  @ApiOperation({ summary: 'Строки маркета', description: REVIEW_DOCS.rows })
  @ApiOkResponse({
    description: 'Строки.',
    standardSchema: ReviewRowListSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async rows(
    @Param('id', { schema: TaskIdSchema }) id: string,
    @Query({ schema: ReviewRowsQuerySchema }) query: ReviewRowsQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<{ items: ReviewRow[] }> {
    return { items: await this.queries.rows(id, query, admin.regionScope) };
  }

  @Post(':id/send-to-approval')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(Permission.ReviewEdit)
  @ApiOperation({
    summary: 'Передать на утверждение',
    description: REVIEW_DOCS.send,
  })
  @ApiNoContentResponse({ description: 'Маркет ждёт утверждения.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.CONFLICT)
  send(
    @Param('id', { schema: TaskIdSchema }) id: string,
    @Body({ schema: TaskVersionSchema }) body: TaskVersionRequest,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<void> {
    return this.markets.sendToApproval(
      id,
      body.version,
      {
        actorId: admin.userId,
        scope: admin.regionScope,
        fourEyesExempt: admin.role === UserRole.Super,
      },
      body.accept_not_marked === true,
    );
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(Permission.ReviewApprove)
  @ApiOperation({
    summary: 'Утвердить маркет',
    description: REVIEW_DOCS.approve,
  })
  @ApiNoContentResponse({ description: 'Маркет утверждён.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.CONFLICT)
  approve(
    @Param('id', { schema: TaskIdSchema }) id: string,
    @Body({ schema: TaskVersionSchema }) body: TaskVersionRequest,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<void> {
    return this.markets.approve(
      id,
      body.version,
      {
        actorId: admin.userId,
        scope: admin.regionScope,
        fourEyesExempt: admin.role === UserRole.Super,
      },
      body.accept_not_marked === true,
    );
  }
}
