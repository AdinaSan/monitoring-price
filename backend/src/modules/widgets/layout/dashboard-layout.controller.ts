import { Body, Delete, Get, Put } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../../common/decorators/api-error-responses.decorator';
import { ApiTag } from '../../../common/swagger/api-tags';
import type { AdminPrincipal } from '../../access/admin-principal';
import { CurrentAdmin } from '../../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../../access/decorators/require-permissions.decorator';
import { Permission } from '../../access/permission.enum';
import { DashboardLayoutService } from './dashboard-layout.service';
import { LAYOUT_DOCS } from './dashboard-layout.docs';
import {
  type DashboardLayout,
  DashboardLayoutSchema,
  type SaveDashboardLayout,
  SaveDashboardLayoutSchema,
} from './dto/dashboard-layout.dto';

const LAYOUT_OK = {
  description: 'Раскладка дашборда.',
  standardSchema: DashboardLayoutSchema,
};

/** Раскладка дашборда текущего пользователя (BE-7.04). */
@AdminController('dashboard/layout', ApiTag.AdminDashboard)
@RequirePermissions(Permission.DashboardView)
export class DashboardLayoutController {
  constructor(private readonly layouts: DashboardLayoutService) {}

  @Get()
  @ApiOperation({ summary: 'Раскладка дашборда', description: LAYOUT_DOCS.get })
  @ApiOkResponse(LAYOUT_OK)
  @ApiStandardErrors()
  get(@CurrentAdmin() admin: AdminPrincipal): Promise<DashboardLayout> {
    return this.layouts.get(admin);
  }

  @Put()
  @ApiOperation({
    summary: 'Сохранить раскладку дашборда',
    description: LAYOUT_DOCS.save,
  })
  @ApiOkResponse(LAYOUT_OK)
  @ApiStandardErrors()
  save(
    @Body({ schema: SaveDashboardLayoutSchema }) body: SaveDashboardLayout,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<DashboardLayout> {
    return this.layouts.save(admin, body);
  }

  @Delete()
  @ApiOperation({
    summary: 'Вернуть раскладку по умолчанию',
    description: LAYOUT_DOCS.reset,
  })
  @ApiOkResponse(LAYOUT_OK)
  @ApiStandardErrors()
  reset(@CurrentAdmin() admin: AdminPrincipal): Promise<DashboardLayout> {
    return this.layouts.reset(admin);
  }
}
