import { Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../../common/decorators/admin-controller.decorator';
import { ApiTag } from '../../../common/swagger/api-tags';
import { RequirePermissions } from '../../access/decorators/require-permissions.decorator';
import { Permission } from '../../access/permission.enum';
import {
  type WidgetCatalog,
  widgetCatalog,
  WidgetCatalogSchema,
} from '../catalog/widget-catalog.dto';
import { WIDGETS_API_PATH, WIDGETS_ROUTE } from '../widgets.constants';
import { WIDGETS_DOCS } from '../widgets.docs';

/** «Каталог виджетов» (BE-7.04). */
@AdminController(WIDGETS_ROUTE, ApiTag.AdminWidgets)
@RequirePermissions(Permission.DashboardView)
export class WidgetsCatalogController {
  @Get()
  @ApiOperation({
    summary: 'Каталог виджетов',
    description: WIDGETS_DOCS.catalog,
  })
  @ApiOkResponse({
    description: 'Виджеты.',
    standardSchema: WidgetCatalogSchema,
  })
  catalog(): WidgetCatalog {
    return widgetCatalog(WIDGETS_API_PATH);
  }
}
