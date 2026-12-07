import {
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
} from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import { XLSX_MIME_TYPE } from '../../common/xlsx/xlsx.constants';
import { Actor } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  ImportSessionIdParamSchema,
  type ImportSessionQuery,
  ImportSessionQuerySchema,
} from '../imports/dto/import-session.dto';
import {
  ApiXlsxFileBody,
  ApiXlsxUpload,
} from '../imports/upload/api-xlsx-upload.decorator';
import type { UploadedXlsxFile } from '../imports/upload/uploaded-file';
import {
  type SkuImportSession,
  SkuImportSessionSchema,
} from './dto/sku-import.dto';
import { SKU_IMPORT_SESSION_EXAMPLE } from './dto/sku-import.examples';
import { SKU_IMPORT_DOCS } from './sku-import.docs';
import { SkuImportService } from './sku-import.service';
import { SkuImportTemplateService } from './sku-import-template.service';

const TEMPLATE_FILE_NAME = 'sku-catalog-template.xlsx';
const SESSION_OK = {
  standardSchema: SkuImportSessionSchema,
  example: SKU_IMPORT_SESSION_EXAMPLE,
} as const;

@AdminController('skus', ApiTag.AdminCatalog)
@RequirePermissions(Permission.SettingsManage)
export class SkuImportController {
  constructor(
    private readonly imports: SkuImportService,
    private readonly template: SkuImportTemplateService,
  ) {}

  @Get('import/template')
  @Header('Content-Type', XLSX_MIME_TYPE)
  @Header('Content-Disposition', `attachment; filename="${TEMPLATE_FILE_NAME}"`)
  @ApiOperation({
    summary: 'Шаблон загрузки SKU',
    description: SKU_IMPORT_DOCS.template,
  })
  @ApiProduces(XLSX_MIME_TYPE)
  @ApiOkResponse({
    description: `Файл \`${TEMPLATE_FILE_NAME}\`.`,
    schema: { type: 'string', format: 'binary' },
  })
  async downloadTemplate(): Promise<StreamableFile> {
    return new StreamableFile(await this.template.build());
  }

  @Post('imports')
  @ApiOperation({
    summary: 'Проверить файл справочника',
    description: SKU_IMPORT_DOCS.upload,
  })
  @ApiXlsxFileBody(
    'Файл справочника SKU по шаблону `GET /admin/skus/import/template`.',
  )
  @ApiXlsxUpload({
    missingColumnsExample: {
      missing: ['code'],
      expected_headers: ['Код SAP', 'Наименование'],
    },
  })
  @ApiCreatedResponse({
    ...SESSION_OK,
    description: 'Файл проверен, загрузка создана (`draft`).',
  })
  @ApiStandardErrors()
  upload(
    @UploadedFile() file: UploadedXlsxFile | undefined,
    @Actor() actor: ActorContext,
  ): Promise<SkuImportSession> {
    return this.imports.upload(file, actor);
  }

  @Get('imports/:importId')
  @ApiOperation({
    summary: 'Отчёт загрузки справочника',
    description: SKU_IMPORT_DOCS.get,
  })
  @ApiOkResponse({ ...SESSION_OK, description: 'Сводка и страница отчёта.' })
  @ApiStandardErrors(
    ErrorCode.NOT_FOUND,
    ErrorCode.IMPORT_EXPIRED,
    ErrorCode.IMPORT_DISCARDED,
  )
  get(
    @Param('importId', { schema: ImportSessionIdParamSchema }) id: string,
    @Query({ schema: ImportSessionQuerySchema }) query: ImportSessionQuery,
  ): Promise<SkuImportSession> {
    return this.imports.get(id, query);
  }

  @Post('imports/:importId/apply')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Применить загрузку справочника',
    description: SKU_IMPORT_DOCS.apply,
  })
  @ApiOkResponse({
    ...SESSION_OK,
    description: 'Применено (`applied`, `result`).',
  })
  @ApiStandardErrors(
    ErrorCode.NOT_FOUND,
    ErrorCode.IMPORT_HAS_ERRORS,
    ErrorCode.IMPORT_OUTDATED,
    ErrorCode.IMPORT_EXPIRED,
    ErrorCode.IMPORT_DISCARDED,
  )
  apply(
    @Param('importId', { schema: ImportSessionIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<SkuImportSession> {
    return this.imports.apply(id, actor);
  }

  @Delete('imports/:importId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Отменить загрузку справочника',
    description: SKU_IMPORT_DOCS.discard,
  })
  @ApiNoContentResponse({ description: 'Загрузка отменена.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.IMPORT_ALREADY_APPLIED)
  discard(
    @Param('importId', { schema: ImportSessionIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<void> {
    return this.imports.discard(id, actor);
  }
}
