import {
  Body,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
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
  type CreateOurStoreRequest,
  CreateOurStoreRequestSchema,
  type ListOurStoresQuery,
  ListOurStoresQuerySchema,
  OUR_STORE_DETAIL_EXAMPLE,
  OUR_STORE_PAGE_EXAMPLE,
  type OurStore,
  type OurStoreDetail,
  OurStoreDetailSchema,
  OurStoreIdParamSchema,
  OurStorePageSchema,
  type UpdateOurStoreRequest,
  UpdateOurStoreRequestSchema,
} from './dto/our-store.dto';
import { OUR_STORES_DOCS } from './our-stores.docs';
import { OurStoresService } from './our-stores.service';

const CODE_TAKEN = {
  description: 'Магазин с таким кодом уже есть. `details.field = code`.',
  details: { entity: LocationEntity.OurStore, field: 'code' },
};
const CITY_ARCHIVED = {
  description: 'Город в архиве.',
  details: {
    entity: LocationEntity.City,
    id: OUR_STORE_DETAIL_EXAMPLE.city_id,
  },
};
const PAIR_MISMATCH = {
  description: 'Новый город вне региона парных маркетов.',
  details: {
    our_store_id: OUR_STORE_DETAIL_EXAMPLE.id,
    store_ids: [OUR_STORE_DETAIL_EXAMPLE.paired_stores[0].id],
  },
};
const DETAIL_OK = {
  standardSchema: OurStoreDetailSchema,
  example: OUR_STORE_DETAIL_EXAMPLE,
};

@AdminController('our-stores', ApiTag.AdminOurStores)
export class OurStoresController {
  constructor(private readonly ourStores: OurStoresService) {}

  @Get()
  @ApiOperation({ summary: 'Наши магазины', description: OUR_STORES_DOCS.list })
  @ApiOkResponse({
    description: 'Страница магазинов.',
    standardSchema: OurStorePageSchema,
    example: OUR_STORE_PAGE_EXAMPLE,
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: ListOurStoresQuerySchema }) query: ListOurStoresQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<OurStore>> {
    return this.ourStores.list(query, admin);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Наш магазин по id',
    description: OUR_STORES_DOCS.get,
  })
  @ApiOkResponse({ description: 'Магазин с парными маркетами.', ...DETAIL_OK })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(
    @Param('id', { schema: OurStoreIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<OurStoreDetail> {
    return this.ourStores.get(id, admin);
  }

  @Post()
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Создать наш магазин',
    description: OUR_STORES_DOCS.create,
  })
  @ApiCreatedResponse({ description: 'Магазин создан.', ...DETAIL_OK })
  @ApiErrorResponse(ErrorCode.LOCATION_NAME_TAKEN, CODE_TAKEN)
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, CITY_ARCHIVED)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  create(
    @Body({ schema: CreateOurStoreRequestSchema }) body: CreateOurStoreRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<OurStoreDetail> {
    return this.ourStores.create(body, admin, actor);
  }

  @Patch(':id')
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Изменить наш магазин',
    description: OUR_STORES_DOCS.update,
  })
  @ApiOkResponse({ description: 'Магазин обновлён.', ...DETAIL_OK })
  @ApiErrorResponse(ErrorCode.LOCATION_NAME_TAKEN, CODE_TAKEN)
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, CITY_ARCHIVED)
  @ApiErrorResponse(ErrorCode.STORE_PAIR_REGION_MISMATCH, PAIR_MISMATCH)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  update(
    @Param('id', { schema: OurStoreIdParamSchema }) id: string,
    @Body({ schema: UpdateOurStoreRequestSchema }) body: UpdateOurStoreRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<OurStoreDetail> {
    return this.ourStores.update(id, body, admin, actor);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Архивировать наш магазин',
    description: OUR_STORES_DOCS.archive,
  })
  @ApiOkResponse({ description: 'Магазин в архиве.', ...DETAIL_OK })
  @ApiErrorResponse(ErrorCode.LOCATION_IN_USE, {
    description: 'У магазина есть действующие парные маркеты.',
    details: { entity: LocationEntity.OurStore, active_paired_stores: 2 },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  archive(
    @Param('id', { schema: OurStoreIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<OurStoreDetail> {
    return this.ourStores.archive(id, admin, actor);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Вернуть наш магазин из архива',
    description: OUR_STORES_DOCS.restore,
  })
  @ApiOkResponse({ description: 'Магазин действует.', ...DETAIL_OK })
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, CITY_ARCHIVED)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  restore(
    @Param('id', { schema: OurStoreIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<OurStoreDetail> {
    return this.ourStores.restore(id, admin, actor);
  }
}
