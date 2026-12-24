import { Body, Get, Param, Post, Query } from '@nestjs/common';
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
import { ChainIdParamSchema } from '../chains/dto/chain.dto';
import { LocationEntity } from '../shared/location-errors';
import { STORE_EXAMPLE } from '../stores/dto/store.dto';
import { COMPETITORS_DOCS } from './competitors.docs';
import { CompetitorsService } from './competitors.service';
import {
  type Competitor,
  COMPETITOR_EXAMPLE,
  COMPETITOR_PAGE_EXAMPLE,
  CompetitorPageSchema,
  CompetitorSchema,
  type ListCompetitorsQuery,
  ListCompetitorsQuerySchema,
} from './dto/competitor.dto';
import {
  type AddCompetitorStoresRequest,
  AddCompetitorStoresRequestSchema,
  type CreateCompetitorRequest,
  CreateCompetitorRequestSchema,
} from './dto/competitor-write.dto';

const DETAIL = {
  standardSchema: CompetitorSchema,
  example: COMPETITOR_EXAMPLE,
};
const ARCHIVED = {
  description:
    'Конкурент, город или наш магазин в архиве. `details.entity` — что именно, `details.store_index` — номер маркета в запросе.',
  details: {
    entity: LocationEntity.City,
    id: STORE_EXAMPLE.city_id,
    store_index: 0,
  },
};
const MISMATCH = {
  description: 'Наш магазин и маркет в разных регионах.',
  details: {
    our_store_id: STORE_EXAMPLE.our_store.id,
    store_region_id: STORE_EXAMPLE.region_id,
    our_store_region_id: '0194a1b2-0000-7000-8000-000000000002',
    store_index: 0,
  },
};

@AdminController('competitors', ApiTag.AdminLocations)
export class CompetitorsController {
  constructor(private readonly competitors: CompetitorsService) {}

  @Get()
  @ApiOperation({
    summary: 'Конкуренты с маркетами',
    description: COMPETITORS_DOCS.list,
  })
  @ApiOkResponse({
    description: 'Страница конкурентов.',
    standardSchema: CompetitorPageSchema,
    example: COMPETITOR_PAGE_EXAMPLE,
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: ListCompetitorsQuerySchema }) query: ListCompetitorsQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<Competitor>> {
    return this.competitors.list(query, admin);
  }

  @Post()
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Создать конкурента с маркетами',
    description: COMPETITORS_DOCS.create,
  })
  @ApiCreatedResponse({ description: 'Конкурент создан.', ...DETAIL })
  @ApiErrorResponse(ErrorCode.LOCATION_NAME_TAKEN, {
    description:
      'Конкурент с таким названием уже есть среди действующих. `details.field = name`.',
    details: { entity: LocationEntity.Chain, field: 'name' },
  })
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, ARCHIVED)
  @ApiErrorResponse(ErrorCode.STORE_PAIR_REGION_MISMATCH, MISMATCH)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  create(
    @Body({ schema: CreateCompetitorRequestSchema })
    body: CreateCompetitorRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<Competitor> {
    return this.competitors.create(body, admin, actor);
  }

  @Post(':id/stores')
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Добавить маркеты конкуренту',
    description: COMPETITORS_DOCS.addStores,
  })
  @ApiCreatedResponse({
    description: 'Маркеты добавлены; в ответе — конкурент целиком.',
    ...DETAIL,
  })
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, ARCHIVED)
  @ApiErrorResponse(ErrorCode.STORE_PAIR_REGION_MISMATCH, MISMATCH)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  addStores(
    @Param('id', { schema: ChainIdParamSchema }) id: string,
    @Body({ schema: AddCompetitorStoresRequestSchema })
    body: AddCompetitorStoresRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<Competitor> {
    return this.competitors.addStores(id, body, admin, actor);
  }
}
