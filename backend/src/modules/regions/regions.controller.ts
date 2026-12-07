import { Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import type { AdminPrincipal } from '../access/admin-principal';
import { CurrentAdmin } from '../access/decorators/current-admin.decorator';
import { RegionIdParamSchema } from './dto/region.dto';
import {
  type ListRegionsQuery,
  ListRegionsQuerySchema,
  REGION_ADMIN_EXAMPLE,
  type RegionAdmin,
  type RegionAdminList,
  RegionAdminListSchema,
  RegionAdminSchema,
} from './dto/region-admin.dto';
import { REGIONS_DOCS } from './regions.docs';
import { RegionsAdminService } from './regions-admin.service';

@AdminController('regions', ApiTag.AdminRegions)
export class RegionsController {
  constructor(private readonly regions: RegionsAdminService) {}

  @Get()
  @ApiOperation({ summary: 'Мои регионы', description: REGIONS_DOCS.list })
  @ApiOkResponse({
    description: 'Регионы пользователя со счётчиками.',
    standardSchema: RegionAdminListSchema,
    example: { items: [REGION_ADMIN_EXAMPLE] },
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: ListRegionsQuerySchema }) query: ListRegionsQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<RegionAdminList> {
    return this.regions.list(query, admin);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Регион по id', description: REGIONS_DOCS.get })
  @ApiOkResponse({
    description: 'Регион.',
    standardSchema: RegionAdminSchema,
    example: REGION_ADMIN_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(
    @Param('id', { schema: RegionIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<RegionAdmin> {
    return this.regions.get(id, admin);
  }
}
