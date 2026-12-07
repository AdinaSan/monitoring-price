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
import { CitiesService } from './cities.service';
import { CITIES_DOCS } from './cities.docs';
import {
  CITY_EXAMPLE,
  CITY_PAGE_EXAMPLE,
  type City,
  CityIdParamSchema,
  CityPageSchema,
  CitySchema,
  type CreateCityRequest,
  CreateCityRequestSchema,
  type ListCitiesQuery,
  ListCitiesQuerySchema,
  type UpdateCityRequest,
  UpdateCityRequestSchema,
} from './dto/city.dto';

const NAME_TAKEN = {
  description:
    'В регионе уже есть действующий город с таким названием. `details.field = name_ru`.',
  details: { entity: LocationEntity.City, field: 'name_ru' },
};
const ARCHIVED = {
  description: 'Регион города в архиве.',
  details: { entity: LocationEntity.Region, id: CITY_EXAMPLE.region_id },
};

@AdminController('cities', ApiTag.AdminLocations)
export class CitiesController {
  constructor(private readonly cities: CitiesService) {}

  @Get()
  @ApiOperation({ summary: 'Города', description: CITIES_DOCS.list })
  @ApiOkResponse({
    description: 'Страница городов.',
    standardSchema: CityPageSchema,
    example: CITY_PAGE_EXAMPLE,
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: ListCitiesQuerySchema }) query: ListCitiesQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<City>> {
    return this.cities.list(query, admin);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Город по id', description: CITIES_DOCS.get })
  @ApiOkResponse({
    description: 'Город.',
    standardSchema: CitySchema,
    example: CITY_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(
    @Param('id', { schema: CityIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<City> {
    return this.cities.get(id, admin);
  }

  @Post()
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({ summary: 'Создать город', description: CITIES_DOCS.create })
  @ApiCreatedResponse({
    description: 'Город создан.',
    standardSchema: CitySchema,
    example: CITY_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.LOCATION_NAME_TAKEN, NAME_TAKEN)
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, ARCHIVED)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  create(
    @Body({ schema: CreateCityRequestSchema }) body: CreateCityRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<City> {
    return this.cities.create(body, admin, actor);
  }

  @Patch(':id')
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({ summary: 'Изменить город', description: CITIES_DOCS.update })
  @ApiOkResponse({
    description: 'Город обновлён.',
    standardSchema: CitySchema,
    example: CITY_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.LOCATION_NAME_TAKEN, NAME_TAKEN)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  update(
    @Param('id', { schema: CityIdParamSchema }) id: string,
    @Body({ schema: UpdateCityRequestSchema }) body: UpdateCityRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<City> {
    return this.cities.update(id, body, admin, actor);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Архивировать город',
    description: CITIES_DOCS.archive,
  })
  @ApiOkResponse({
    description: 'Город в архиве.',
    standardSchema: CitySchema,
    example: { ...CITY_EXAMPLE, archived_at: '2026-12-07T10:00:00.000Z' },
  })
  @ApiErrorResponse(ErrorCode.LOCATION_IN_USE, {
    description: 'В городе есть действующие маркеты или наши магазины.',
    details: {
      entity: LocationEntity.City,
      active_stores: 24,
      active_our_stores: 3,
    },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  archive(
    @Param('id', { schema: CityIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<City> {
    return this.cities.archive(id, admin, actor);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Вернуть город из архива',
    description: CITIES_DOCS.restore,
  })
  @ApiOkResponse({
    description: 'Город действует.',
    standardSchema: CitySchema,
    example: CITY_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.LOCATION_NAME_TAKEN, NAME_TAKEN)
  @ApiErrorResponse(ErrorCode.LOCATION_ARCHIVED, ARCHIVED)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  restore(
    @Param('id', { schema: CityIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<City> {
    return this.cities.restore(id, admin, actor);
  }
}
