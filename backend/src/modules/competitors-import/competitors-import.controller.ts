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
import type { AdminPrincipal } from '../access/admin-principal';
import {
  Actor,
  CurrentAdmin,
} from '../access/decorators/current-admin.decorator';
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
import { COMPETITORS_IMPORT_DOCS } from './competitors-import.docs';
import { CompetitorsImportService } from './competitors-import.service';
import {
  COMPETITOR_IMPORT_SESSION_EXAMPLE,
  type CompetitorImportSession,
  CompetitorImportSessionSchema,
} from './dto/competitors-import.dto';
import { COMPETITORS_TEMPLATE_FILE_NAME as TEMPLATE_FILE_NAME } from './template/competitors-template';
import { CompetitorsTemplateService } from './template/competitors-template.service';

const SESSION_OK = {
  standardSchema: CompetitorImportSessionSchema,
  example: COMPETITOR_IMPORT_SESSION_EXAMPLE,
} as const;

@AdminController('competitors', ApiTag.AdminLocations)
@RequirePermissions(Permission.SettingsManage)
export class CompetitorsImportController {
  constructor(
    private readonly imports: CompetitorsImportService,
    private readonly template: CompetitorsTemplateService,
  ) {}

  @Get('import/template')
  @Header('Content-Type', XLSX_MIME_TYPE)
  @Header('Content-Disposition', `attachment; filename="${TEMPLATE_FILE_NAME}"`)
  @ApiOperation({
    summary: 'Шаблон загрузки конкурентов',
    description: COMPETITORS_IMPORT_DOCS.template,
  })
  @ApiProduces(XLSX_MIME_TYPE)
  @ApiOkResponse({
    description: `Файл \`${TEMPLATE_FILE_NAME}\`.`,
    schema: { type: 'string', format: 'binary' },
  })
  async downloadTemplate(
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<StreamableFile> {
    return new StreamableFile(await this.template.build(admin.regionScope));
  }

  @Post('imports')
  @ApiOperation({
    summary: 'Проверить файл конкурентов',
    description: COMPETITORS_IMPORT_DOCS.upload,
  })
  @ApiXlsxFileBody(
    'Файл конкурентов по шаблону `GET /admin/competitors/import/template`.',
  )
  @ApiXlsxUpload({
    missingColumnsExample: {
      missing: ['city'],
      expected_headers: ['Конкурент', 'Вид', 'Город', 'Маркет'],
    },
  })
  @ApiCreatedResponse({
    ...SESSION_OK,
    description: 'Файл проверен, загрузка создана (`draft`).',
  })
  @ApiStandardErrors()
  upload(
    @UploadedFile() file: UploadedXlsxFile | undefined,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<CompetitorImportSession> {
    return this.imports.upload(file, admin, actor);
  }

  @Get('imports/:importId')
  @ApiOperation({
    summary: 'Отчёт загрузки конкурентов',
    description: COMPETITORS_IMPORT_DOCS.get,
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
  ): Promise<CompetitorImportSession> {
    return this.imports.get(id, query);
  }

  @Post('imports/:importId/apply')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Применить загрузку конкурентов',
    description: COMPETITORS_IMPORT_DOCS.apply,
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
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<CompetitorImportSession> {
    return this.imports.apply(id, admin, actor);
  }

  @Delete('imports/:importId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Отменить загрузку конкурентов',
    description: COMPETITORS_IMPORT_DOCS.discard,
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
