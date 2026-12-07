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
import { CHAINS_DOCS } from './chains.docs';
import { ChainsService } from './chains.service';
import {
  CHAIN_EXAMPLE,
  CHAIN_PAGE_EXAMPLE,
  type Chain,
  ChainIdParamSchema,
  ChainPageSchema,
  ChainSchema,
  type CreateChainRequest,
  CreateChainRequestSchema,
  type ListChainsQuery,
  ListChainsQuerySchema,
  type UpdateChainRequest,
  UpdateChainRequestSchema,
} from './dto/chain.dto';

const NAME_TAKEN = {
  description:
    'Сеть с таким названием уже есть среди действующих. `details.field = name`.',
  details: { entity: LocationEntity.Chain, field: 'name' },
};

@AdminController('chains', ApiTag.AdminLocations)
export class ChainsController {
  constructor(private readonly chains: ChainsService) {}

  @Get()
  @ApiOperation({ summary: 'Сети и базары', description: CHAINS_DOCS.list })
  @ApiOkResponse({
    description: 'Страница сетей.',
    standardSchema: ChainPageSchema,
    example: CHAIN_PAGE_EXAMPLE,
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: ListChainsQuerySchema }) query: ListChainsQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<Chain>> {
    return this.chains.list(query, admin);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Сеть по id', description: CHAINS_DOCS.get })
  @ApiOkResponse({
    description: 'Сеть.',
    standardSchema: ChainSchema,
    example: CHAIN_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(
    @Param('id', { schema: ChainIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Chain> {
    return this.chains.get(id, admin);
  }

  @Post()
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({ summary: 'Создать сеть', description: CHAINS_DOCS.create })
  @ApiCreatedResponse({
    description: 'Сеть создана.',
    standardSchema: ChainSchema,
    example: CHAIN_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.LOCATION_NAME_TAKEN, NAME_TAKEN)
  @ApiStandardErrors()
  create(
    @Body({ schema: CreateChainRequestSchema }) body: CreateChainRequest,
    @Actor() actor: ActorContext,
  ): Promise<Chain> {
    return this.chains.create(body, actor);
  }

  @Patch(':id')
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({ summary: 'Изменить сеть', description: CHAINS_DOCS.update })
  @ApiOkResponse({
    description: 'Сеть обновлена.',
    standardSchema: ChainSchema,
    example: CHAIN_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.LOCATION_NAME_TAKEN, NAME_TAKEN)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  update(
    @Param('id', { schema: ChainIdParamSchema }) id: string,
    @Body({ schema: UpdateChainRequestSchema }) body: UpdateChainRequest,
    @Actor() actor: ActorContext,
  ): Promise<Chain> {
    return this.chains.update(id, body, actor);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Архивировать сеть',
    description: CHAINS_DOCS.archive,
  })
  @ApiOkResponse({
    description: 'Сеть в архиве.',
    standardSchema: ChainSchema,
    example: {
      ...CHAIN_EXAMPLE,
      archived_at: '2026-12-07T10:00:00.000Z',
      stores_count: 0,
    },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  archive(
    @Param('id', { schema: ChainIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<Chain> {
    return this.chains.archive(id, actor);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Вернуть сеть из архива',
    description: CHAINS_DOCS.restore,
  })
  @ApiOkResponse({
    description: 'Сеть действует.',
    standardSchema: ChainSchema,
    example: CHAIN_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.LOCATION_NAME_TAKEN, NAME_TAKEN)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  restore(
    @Param('id', { schema: ChainIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<Chain> {
    return this.chains.restore(id, actor);
  }
}
