import { Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import type { AdminPrincipal } from '../access/admin-principal';
import { CurrentAdmin } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  type CategoryReportDto,
  type CategoryReportQuery,
  CategoryReportQuerySchema,
  CategoryReportSchema,
} from './dto/category-report.dto';
import {
  type BasketIndexesDto,
  type BasketIndexesQuery,
  BasketIndexesQuerySchema,
  BasketIndexesSchema,
  type IndexQuery,
  IndexQuerySchema,
  type IndexReportDto,
  IndexReportSchema,
} from './dto/index-report.dto';
import { INDEXES_DOCS } from './indexes.docs';
import { IndexesService } from './indexes.service';

@AdminController('indexes', ApiTag.AdminIndexes)
@RequirePermissions(Permission.IndexesView)
export class IndexesController {
  constructor(private readonly indexes: IndexesService) {}

  @Get()
  @ApiOperation({
    summary: 'PI волны в разрезе',
    description: INDEXES_DOCS.report,
  })
  @ApiOkResponse({
    description: 'PI по разрезу.',
    standardSchema: IndexReportSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  report(
    @Query({ schema: IndexQuerySchema }) query: IndexQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<IndexReportDto> {
    return this.indexes.report(query, admin.regionScope);
  }

  @Get('baskets')
  @ApiOperation({
    summary: 'PI по конкурентам и корзинам недели',
    description: INDEXES_DOCS.baskets,
  })
  @ApiOkResponse({
    description: 'PI сетей по корзинам.',
    standardSchema: BasketIndexesSchema,
  })
  @ApiStandardErrors()
  byBasket(
    @Query({ schema: BasketIndexesQuerySchema }) query: BasketIndexesQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<BasketIndexesDto> {
    return this.indexes.byBasket(query, admin.regionScope);
  }

  @Get('report')
  @ApiOperation({
    summary: 'Отчёт по категориям и КМ',
    description: INDEXES_DOCS.categoryReport,
  })
  @ApiOkResponse({
    description: 'Строки «группа × конкурент».',
    standardSchema: CategoryReportSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  categoryReport(
    @Query({ schema: CategoryReportQuerySchema }) query: CategoryReportQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<CategoryReportDto> {
    return this.indexes.categoryReport(query, admin.regionScope);
  }
}
