import {
  Body,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AdminController } from '../../../common/decorators/admin-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../../common/decorators/api-error-responses.decorator';
import type { Paginated } from '../../../common/dto/pagination.dto';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import { ApiTag } from '../../../common/swagger/api-tags';
import type { AdminPrincipal } from '../../access/admin-principal';
import {
  Actor,
  CurrentAdmin,
} from '../../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../../access/decorators/require-permissions.decorator';
import { Permission } from '../../access/permission.enum';
import { LocationEntity } from '../shared/location-errors';
import {
  type CreateStoreRequest,
  CreateStoreRequestSchema,
  type ListStoresQuery,
  ListStoresQuerySchema,
  type PairStoreRequest,
  PairStoreRequestSchema,
  type Store,
  type StoreDetail,
  StoreDetailSchema,
  STORE_DETAIL_EXAMPLE,
  StoreIdParamSchema,
  STORE_PAGE_EXAMPLE,
  StorePageSchema,
  type UpdateStoreRequest,
  UpdateStoreRequestSchema,
} from './dto/store.dto';
import {
  type SetStoreRoleRequest,
  SetStoreRoleRequestSchema,
} from './dto/store-role.dto';
import { StorePairingService } from './store-pairing.service';
import { StoreRoleService } from './store-role.service';
import { STORES_DOCS } from './stores.docs';
import { StoresService } from './stores.service';

const DETAIL = {
  standardSchema: StoreDetailSchema,
  example: STORE_DETAIL_EXAMPLE,
};
const ARCHIVED = {
  description:
    'Сеть, город, наш магазин или сам маркет в архиве. `details.entity` — что именно.',
  details: { entity: LocationEntity.City, id: STORE_DETAIL_EXAMPLE.city_id },
};
const MISMATCH = {
  description: 'Наш магазин и маркет в разных регионах.',
  details: {
    our_store_id: STORE_DETAIL_EXAMPLE.our_store.id,
    store_region_id: STORE_DETAIL_EXAMPLE.region_id,
    our_store_region_id: '0194a1b2-0000-7000-8000-000000000002',
  },
};

@AdminController('stores', ApiTag.AdminLocations)
export class StoresController {
  constructor(
    private readonly stores: StoresService,
    private readonly pairing: StorePairingService,
    private readonly roles: StoreRoleService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Маркеты конкурентов',
    description: STORES_DOCS.list,
  })
  @ApiOkResponse({
    description: 'Страница маркетов.',
    standardSchema: StorePageSchema,
    example: STORE_PAGE_EXAMPLE,
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: ListStoresQuerySchema }) query: ListStoresQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<Store>> {
    return this.stores.list(query, admin);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Карточка маркета', description: STORES_DOCS.get })
  @ApiOkResponse({ description: 'Маркет с корзинами.', ...DETAIL })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(
    @Param('id', { schema: StoreIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<StoreDetail> {
    return this.stores.get(id, admin);
  }

  @Post()
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({ summary: 'Создать маркет', description: STORES_DOCS.create })
  @ApiCreatedResponse({ description: 'Маркет создан.', ...DETAIL })
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, ARCHIVED)
  @ApiErrorResponse(ErrorCode.STORE_PAIR_REGION_MISMATCH, MISMATCH)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  create(
    @Body({ schema: CreateStoreRequestSchema }) body: CreateStoreRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<StoreDetail> {
    return this.stores.create(body, admin, actor);
  }

  @Patch(':id')
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({ summary: 'Изменить маркет', description: STORES_DOCS.update })
  @ApiOkResponse({ description: 'Маркет обновлён.', ...DETAIL })
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, ARCHIVED)
  @ApiErrorResponse(ErrorCode.STORE_PAIR_REGION_MISMATCH, MISMATCH)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  update(
    @Param('id', { schema: StoreIdParamSchema }) id: string,
    @Body({ schema: UpdateStoreRequestSchema }) body: UpdateStoreRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<StoreDetail> {
    return this.stores.update(id, body, admin, actor);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Архивировать маркет',
    description: STORES_DOCS.archive,
  })
  @ApiOkResponse({ description: 'Маркет в архиве.', ...DETAIL })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  archive(
    @Param('id', { schema: StoreIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<StoreDetail> {
    return this.stores.archive(id, admin, actor);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Вернуть маркет из архива',
    description: STORES_DOCS.restore,
  })
  @ApiOkResponse({ description: 'Маркет действует.', ...DETAIL })
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, ARCHIVED)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  restore(
    @Param('id', { schema: StoreIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<StoreDetail> {
    return this.stores.restore(id, admin, actor);
  }

  @Put(':id/our-store')
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Задать пару с нашим магазином',
    description: STORES_DOCS.pair,
  })
  @ApiOkResponse({ description: 'Пара задана.', ...DETAIL })
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, ARCHIVED)
  @ApiErrorResponse(ErrorCode.STORE_PAIR_REGION_MISMATCH, MISMATCH)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  pair(
    @Param('id', { schema: StoreIdParamSchema }) id: string,
    @Body({ schema: PairStoreRequestSchema }) body: PairStoreRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<StoreDetail> {
    return this.pairing.pair(id, body.our_store_id, admin, actor);
  }

  @Delete(':id/our-store')
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Снять пару с нашим магазином',
    description: STORES_DOCS.unpair,
  })
  @ApiOkResponse({ description: 'Пары нет.', ...DETAIL })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  unpair(
    @Param('id', { schema: StoreIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<StoreDetail> {
    return this.pairing.unpair(id, admin, actor);
  }

  @Put(':id/role')
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Основной или резервный маркет',
    description: STORES_DOCS.role,
  })
  @ApiOkResponse({ description: 'Роль задана.', ...DETAIL })
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, ARCHIVED)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  setRole(
    @Param('id', { schema: StoreIdParamSchema }) id: string,
    @Body({ schema: SetStoreRoleRequestSchema }) body: SetStoreRoleRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<StoreDetail> {
    return this.roles.set(id, body, admin, actor);
  }
}
