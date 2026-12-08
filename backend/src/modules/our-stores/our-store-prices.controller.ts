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
import { LocationEntity } from '../locations/shared/location-errors';
import {
  BasketItemIdParamSchema,
  type ListOurStorePricesQuery,
  ListOurStorePricesQuerySchema,
  OUR_STORE_PRICE_EXAMPLE,
  OUR_STORE_PRICE_GAP_PAGE_EXAMPLE,
  OUR_STORE_PRICE_PAGE_EXAMPLE,
  type OurStorePrice,
  type OurStorePriceGap,
  OurStorePriceGapPageSchema,
  type OurStorePriceList,
  OurStorePriceListSchema,
  OurStorePricePageSchema,
  type UpsertOurStorePricesRequest,
  UpsertOurStorePricesRequestSchema,
} from './dto/our-store-price.dto';
import { OurStoreIdParamSchema } from './dto/our-store.dto';
import { OUR_STORE_PRICES_DOCS } from './our-store-prices.docs';
import { OurStorePricesService } from './our-store-prices.service';

@AdminController('our-stores/:id/prices', ApiTag.AdminOurStores)
export class OurStorePricesController {
  constructor(private readonly prices: OurStorePricesService) {}

  @Get()
  @ApiOperation({
    summary: 'Цены нашего магазина',
    description: OUR_STORE_PRICES_DOCS.list,
  })
  @ApiOkResponse({
    description: 'Страница цен.',
    standardSchema: OurStorePricePageSchema,
    example: OUR_STORE_PRICE_PAGE_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  list(
    @Param('id', { schema: OurStoreIdParamSchema }) id: string,
    @Query({ schema: ListOurStorePricesQuerySchema })
    query: ListOurStorePricesQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<OurStorePrice>> {
    return this.prices.list(id, query, admin);
  }

  @Get('missing')
  @ApiOperation({
    summary: 'Позиции корзин без цены магазина',
    description: OUR_STORE_PRICES_DOCS.missing,
  })
  @ApiOkResponse({
    description: 'Страница позиций без цены.',
    standardSchema: OurStorePriceGapPageSchema,
    example: OUR_STORE_PRICE_GAP_PAGE_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  listMissing(
    @Param('id', { schema: OurStoreIdParamSchema }) id: string,
    @Query({ schema: ListOurStorePricesQuerySchema })
    query: ListOurStorePricesQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<OurStorePriceGap>> {
    return this.prices.listGaps(id, query, admin);
  }

  @Put()
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Сохранить цены магазина',
    description: OUR_STORE_PRICES_DOCS.upsert,
  })
  @ApiOkResponse({
    description: 'Цены сохранены.',
    standardSchema: OurStorePriceListSchema,
    example: { items: [OUR_STORE_PRICE_EXAMPLE] },
  })
  @ApiErrorResponse(ErrorCode.NOT_FOUND, {
    description:
      'Нет магазина либо строки корзины; для строк — `details.basket_item_ids`.',
    details: { basket_item_ids: [OUR_STORE_PRICE_EXAMPLE.basket_item_id] },
  })
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, {
    description: 'Магазин в архиве.',
    details: {
      entity: LocationEntity.OurStore,
      id: OUR_STORE_PRICE_EXAMPLE.basket_id,
    },
  })
  @ApiStandardErrors()
  upsert(
    @Param('id', { schema: OurStoreIdParamSchema }) id: string,
    @Body({ schema: UpsertOurStorePricesRequestSchema })
    body: UpsertOurStorePricesRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<OurStorePriceList> {
    return this.prices.upsert(id, body, admin, actor);
  }

  @Delete(':basketItemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Удалить цену магазина',
    description: OUR_STORE_PRICES_DOCS.remove,
  })
  @ApiNoContentResponse({ description: 'Цена удалена.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  remove(
    @Param('id', { schema: OurStoreIdParamSchema }) id: string,
    @Param('basketItemId', { schema: BasketItemIdParamSchema })
    basketItemId: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<void> {
    return this.prices.remove(id, basketItemId, admin, actor);
  }
}
