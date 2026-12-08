import { Get, Header, StreamableFile } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProduces } from '@nestjs/swagger';
import { AdminController } from '../../../common/decorators/admin-controller.decorator';
import { ApiTag } from '../../../common/swagger/api-tags';
import { XLSX_MIME_TYPE } from '../../../common/xlsx/xlsx.constants';
import { RequirePermissions } from '../../access/decorators/require-permissions.decorator';
import { Permission } from '../../access/permission.enum';
import { HISTORY_DOCS } from '../history-import.docs';
import { HISTORY_TEMPLATE_FILE_NAME } from './history-template';
import { HistoryTemplateService } from './history-template.service';

/** Шаблон файла прошлой волны — те же права, что у загрузки (`settings.manage`). */
@AdminController('history-waves', ApiTag.AdminIndexes)
@RequirePermissions(Permission.SettingsManage)
export class HistoryTemplateController {
  constructor(private readonly template: HistoryTemplateService) {}

  @Get('import/template')
  @Header('Content-Type', XLSX_MIME_TYPE)
  @Header(
    'Content-Disposition',
    `attachment; filename="${HISTORY_TEMPLATE_FILE_NAME}"`,
  )
  @ApiOperation({
    summary: 'Шаблон файла прошлой волны',
    description: HISTORY_DOCS.template,
  })
  @ApiProduces(XLSX_MIME_TYPE)
  @ApiOkResponse({
    description: `Файл \`${HISTORY_TEMPLATE_FILE_NAME}\`.`,
    schema: { type: 'string', format: 'binary' },
  })
  async download(): Promise<StreamableFile> {
    return new StreamableFile(await this.template.build());
  }
}
