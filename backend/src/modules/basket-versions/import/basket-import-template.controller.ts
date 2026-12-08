import { Get, Header, StreamableFile } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProduces } from '@nestjs/swagger';
import { AdminController } from '../../../common/decorators/admin-controller.decorator';
import { ApiTag } from '../../../common/swagger/api-tags';
import { XLSX_MIME_TYPE } from '../../../common/xlsx/xlsx.constants';
import { RequirePermissions } from '../../access/decorators/require-permissions.decorator';
import { Permission } from '../../access/permission.enum';
import { BASKET_VERSIONS_DOCS } from '../basket-versions.docs';
import { BASKET_TEMPLATE_FILE_NAME } from './basket-import-template';
import { BasketImportTemplateService } from './basket-import-template.service';

/** Шаблон файла версии корзины — те же права, что у загрузки (`settings.manage`). */
@AdminController('baskets', ApiTag.AdminBasketVersions)
@RequirePermissions(Permission.SettingsManage)
export class BasketImportTemplateController {
  constructor(private readonly template: BasketImportTemplateService) {}

  @Get('versions/import/template')
  @Header('Content-Type', XLSX_MIME_TYPE)
  @Header(
    'Content-Disposition',
    `attachment; filename="${BASKET_TEMPLATE_FILE_NAME}"`,
  )
  @ApiOperation({
    summary: 'Шаблон файла версии корзины',
    description: BASKET_VERSIONS_DOCS.template,
  })
  @ApiProduces(XLSX_MIME_TYPE)
  @ApiOkResponse({
    description: `Файл \`${BASKET_TEMPLATE_FILE_NAME}\`.`,
    schema: { type: 'string', format: 'binary' },
  })
  async download(): Promise<StreamableFile> {
    return new StreamableFile(await this.template.build());
  }
}
