import {
  Body,
  Delete,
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
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import type { Paginated } from '../../common/dto/pagination.dto';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import { Actor } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  type AddBasketCompetitorRequest,
  AddBasketCompetitorRequestSchema,
  type BasketCompetitor,
  BasketCompetitorListSchema,
  type BasketStore,
  BasketStorePageSchema,
  type BasketStoreSelection,
  BasketStoreSelectionSchema,
  type BasketStoresChange,
  BasketStoresChangeSchema,
  ChainIdParamSchema,
  type ListBasketStoresQuery,
  ListBasketStoresQuerySchema,
} from './dto/basket-links.dto';
import { BasketIdParamSchema } from './dto/basket-requests.dto';
import {
  BASKET_COMPETITOR_EXAMPLE,
  BASKET_STORE_EXAMPLE,
} from './dto/baskets.examples';
import { BasketLinksService } from './basket-links.service';
import { BASKETS_DOCS } from './baskets.docs';

const COMPETITORS_OK = {
  description: 'Конкуренты корзины.',
  standardSchema: BasketCompetitorListSchema,
  example: { items: [BASKET_COMPETITOR_EXAMPLE] },
} as const;
const STORES_CHANGE_OK = {
  description: 'Итог изменения.',
  standardSchema: BasketStoresChangeSchema,
  example: { affected: 3, stores_count: 10 },
} as const;
const STORES_NOT_FOUND = ApiErrorResponse(ErrorCode.NOT_FOUND, {
  description:
    'Нет корзины или неизвестные/архивные маркеты в `store_ids` (`details.store_ids`).',
  details: { field: 'store_ids', store_ids: [BASKET_STORE_EXAMPLE.store_id] },
});

@AdminController('baskets', ApiTag.AdminBaskets)
@RequirePermissions(Permission.SettingsManage)
export class BasketLinksController {
  constructor(private readonly links: BasketLinksService) {}

  @Get(':id/competitors')
  @ApiOperation({
    summary: 'Конкуренты корзины',
    description: BASKETS_DOCS.competitors,
  })
  @ApiOkResponse(COMPETITORS_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async competitors(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
  ): Promise<{ items: BasketCompetitor[] }> {
    return { items: await this.links.competitors(id) };
  }

  @Post(':id/competitors')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Добавить конкурента',
    description: BASKETS_DOCS.addCompetitor,
  })
  @ApiOkResponse(COMPETITORS_OK)
  @ApiErrorResponse(ErrorCode.NOT_FOUND, {
    description:
      'Нет корзины или сеть не найдена / в архиве (`details.field = chain_id`).',
    details: { field: 'chain_id' },
  })
  @ApiStandardErrors(ErrorCode.BASKET_ARCHIVED)
  async addCompetitor(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
    @Body({ schema: AddBasketCompetitorRequestSchema })
    body: AddBasketCompetitorRequest,
    @Actor() actor: ActorContext,
  ): Promise<{ items: BasketCompetitor[] }> {
    return { items: await this.links.addCompetitor(id, body.chain_id, actor) };
  }

  @Delete(':id/competitors/:chainId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Убрать конкурента',
    description: BASKETS_DOCS.removeCompetitor,
  })
  @ApiNoContentResponse({ description: 'Конкурент убран (или его не было).' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.BASKET_ARCHIVED)
  removeCompetitor(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
    @Param('chainId', { schema: ChainIdParamSchema }) chainId: string,
    @Actor() actor: ActorContext,
  ): Promise<void> {
    return this.links.removeCompetitor(id, chainId, actor);
  }

  @Get(':id/stores')
  @ApiOperation({
    summary: 'Маркеты корзины',
    description: BASKETS_DOCS.stores,
  })
  @ApiOkResponse({
    description: 'Страница привязанных маркетов.',
    standardSchema: BasketStorePageSchema,
    example: {
      items: [BASKET_STORE_EXAMPLE],
      meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
    },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  stores(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
    @Query({ schema: ListBasketStoresQuerySchema })
    query: ListBasketStoresQuery,
  ): Promise<Paginated<BasketStore>> {
    return this.links.stores(id, query);
  }

  @Post(':id/stores')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Привязать маркеты',
    description: BASKETS_DOCS.bindStores,
  })
  @ApiOkResponse(STORES_CHANGE_OK)
  @STORES_NOT_FOUND
  @ApiStandardErrors(ErrorCode.BASKET_ARCHIVED)
  bindStores(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
    @Body({ schema: BasketStoreSelectionSchema }) body: BasketStoreSelection,
    @Actor() actor: ActorContext,
  ): Promise<BasketStoresChange> {
    return this.links.bindStores(id, body, actor);
  }

  @Post(':id/stores/unbind')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Отвязать маркеты',
    description: BASKETS_DOCS.unbindStores,
  })
  @ApiOkResponse(STORES_CHANGE_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.BASKET_ARCHIVED)
  unbindStores(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
    @Body({ schema: BasketStoreSelectionSchema }) body: BasketStoreSelection,
    @Actor() actor: ActorContext,
  ): Promise<BasketStoresChange> {
    return this.links.unbindStores(id, body, actor);
  }
}
