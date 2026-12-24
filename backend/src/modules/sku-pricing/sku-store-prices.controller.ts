import {
  Body,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import type { Paginated } from '../../common/dto/pagination.dto';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import type { AdminPrincipal } from '../access/admin-principal';
import {
  Actor,
  CurrentAdmin,
} from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import { OurStoreIdParamSchema } from '../our-stores/dto/our-store.dto';
import { SkuIdParamSchema } from '../skus/dto/sku-requests.dto';
import {
  type ListSkuStorePricesQuery,
  ListSkuStorePricesQuerySchema,
  type SaveSkuStorePriceRequest,
  SaveSkuStorePriceRequestSchema,
  SKU_STORE_PRICE_EXAMPLE,
  SKU_STORE_PRICE_PAGE_EXAMPLE,
  type SkuStorePrice,
  SkuStorePricePageSchema,
  SkuStorePriceSchema,
} from './dto/sku-store-price.dto';
import { SKU_PRICING_DOCS } from './sku-pricing.docs';
import { SkuStorePricesService } from './sku-store-prices.service';

@AdminController('our-stores/:id/sku-prices', ApiTag.AdminOurStores)
@RequirePermissions(Permission.SettingsManage)
export class SkuStorePricesController {
  constructor(private readonly prices: SkuStorePricesService) {}

  @Get()
  @ApiOperation({
    summary: 'Цены магазина для всех корзин',
    description: SKU_PRICING_DOCS.prices,
  })
  @ApiOkResponse({
    description: 'Страница SKU с ценами (или без цены).',
    standardSchema: SkuStorePricePageSchema,
    example: SKU_STORE_PRICE_PAGE_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  list(
    @Param('id', { schema: OurStoreIdParamSchema }) id: string,
    @Query({ schema: ListSkuStorePricesQuerySchema })
    query: ListSkuStorePricesQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<SkuStorePrice>> {
    return this.prices.list(id, query, admin);
  }

  @Put(':skuId')
  @ApiOperation({
    summary: 'Сохранить цену SKU в магазине',
    description: SKU_PRICING_DOCS.savePrice,
  })
  @ApiOkResponse({
    description: 'Цена сохранена.',
    standardSchema: SkuStorePriceSchema,
    example: SKU_STORE_PRICE_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, {
    description: 'Магазин в архиве.',
  })
  @ApiErrorResponse(ErrorCode.CATALOG_ITEM_ARCHIVED, {
    description: 'SKU в архиве — сначала восстановите.',
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  save(
    @Param('id', { schema: OurStoreIdParamSchema }) id: string,
    @Param('skuId', { schema: SkuIdParamSchema }) skuId: string,
    @Body({ schema: SaveSkuStorePriceRequestSchema })
    body: SaveSkuStorePriceRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<SkuStorePrice> {
    return this.prices.save(id, skuId, body, admin, actor);
  }

  @Delete(':skuId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Удалить цену SKU в магазине',
    description: SKU_PRICING_DOCS.removePrice,
  })
  @ApiNoContentResponse({ description: 'Цена удалена.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  remove(
    @Param('id', { schema: OurStoreIdParamSchema }) id: string,
    @Param('skuId', { schema: SkuIdParamSchema }) skuId: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<void> {
    return this.prices.remove(id, skuId, admin, actor);
  }
}
