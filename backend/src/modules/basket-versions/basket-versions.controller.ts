import { Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import type { Paginated } from '../../common/dto/pagination.dto';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import { BasketIdParamSchema } from '../baskets/dto/basket-requests.dto';
import {
  type BasketVersion,
  type BasketVersionDetail,
  BasketVersionDetailSchema,
  BasketVersionIdParamSchema,
  BasketVersionPageSchema,
  type ListVersionItemsQuery,
  ListVersionItemsQuerySchema,
  type ListVersionsQuery,
  ListVersionsQuerySchema,
} from './dto/basket-version.dto';
import {
  type BasketVersionComparison,
  BasketVersionComparisonSchema,
} from './dto/version-comparison.dto';
import { BASKET_VERSIONS_DOCS } from './basket-versions.docs';
import { BasketVersionsService } from './basket-versions.service';

@AdminController('baskets', ApiTag.AdminBasketVersions)
@RequirePermissions(Permission.DashboardView)
export class BasketVersionsController {
  constructor(private readonly versions: BasketVersionsService) {}

  @Get(':id/versions')
  @ApiOperation({
    summary: 'Версии корзины',
    description: BASKET_VERSIONS_DOCS.list,
  })
  @ApiOkResponse({
    description: 'Страница версий.',
    standardSchema: BasketVersionPageSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  list(
    @Param('id', { schema: BasketIdParamSchema }) basketId: string,
    @Query({ schema: ListVersionsQuerySchema }) query: ListVersionsQuery,
  ): Promise<Paginated<BasketVersion>> {
    return this.versions.list(basketId, query);
  }

  @Get(':id/versions/:versionId')
  @ApiOperation({
    summary: 'Версия и её состав',
    description: BASKET_VERSIONS_DOCS.get,
  })
  @ApiOkResponse({
    description: 'Версия и страница состава.',
    standardSchema: BasketVersionDetailSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(
    @Param('id', { schema: BasketIdParamSchema }) basketId: string,
    @Param('versionId', { schema: BasketVersionIdParamSchema })
    versionId: string,
    @Query({ schema: ListVersionItemsQuerySchema })
    query: ListVersionItemsQuery,
  ): Promise<BasketVersionDetail> {
    return this.versions.get(basketId, versionId, query);
  }

  @Get(':id/versions/:fromId/compare/:toId')
  @ApiOperation({
    summary: 'Сравнить две версии',
    description: BASKET_VERSIONS_DOCS.compare,
  })
  @ApiOkResponse({
    description: 'Различия составов.',
    standardSchema: BasketVersionComparisonSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  compare(
    @Param('id', { schema: BasketIdParamSchema }) basketId: string,
    @Param('fromId', { schema: BasketVersionIdParamSchema }) fromId: string,
    @Param('toId', { schema: BasketVersionIdParamSchema }) toId: string,
  ): Promise<BasketVersionComparison> {
    return this.versions.compare(basketId, fromId, toId);
  }
}
