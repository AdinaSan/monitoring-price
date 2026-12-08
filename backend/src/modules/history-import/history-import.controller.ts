import {
  Body,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UploadedFile,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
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
import { ApiXlsxUpload } from '../imports/upload/api-xlsx-upload.decorator';
import type { UploadedXlsxFile } from '../imports/upload/uploaded-file';
import {
  type HistoryImportForm,
  HistoryImportFormSchema,
  type HistoryImportSession,
  HistoryImportSessionSchema,
} from './dto/history-import.dto';
import { HISTORY_DOCS } from './history-import.docs';
import { HistoryImportService } from './history-import.service';

@AdminController('history-waves/imports', ApiTag.AdminIndexes)
@RequirePermissions(Permission.SettingsManage)
export class HistoryImportController {
  constructor(private readonly imports: HistoryImportService) {}

  @Post()
  @ApiOperation({
    summary: 'Проверить файл прошлой волны',
    description: HISTORY_DOCS.upload,
  })
  @ApiXlsxUpload({
    missingColumnsExample: {
      missing: ['competitor_price'],
      expected_headers: ['Розн цена'],
    },
  })
  @ApiCreatedResponse({
    description: 'Файл проверен, загрузка создана (`draft`).',
    standardSchema: HistoryImportSessionSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.CONFLICT)
  upload(
    @UploadedFile() file: UploadedXlsxFile | undefined,
    @Body({ schema: HistoryImportFormSchema }) form: HistoryImportForm,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<HistoryImportSession> {
    return this.imports.upload(file, form, admin.regionScope, actor);
  }

  @Get(':importId')
  @ApiOperation({
    summary: 'Отчёт загрузки прошлой волны',
    description: HISTORY_DOCS.get,
  })
  @ApiOkResponse({
    description: 'Сводка и страница отчёта.',
    standardSchema: HistoryImportSessionSchema,
  })
  @ApiStandardErrors(
    ErrorCode.NOT_FOUND,
    ErrorCode.IMPORT_EXPIRED,
    ErrorCode.IMPORT_DISCARDED,
  )
  get(
    @Param('importId', { schema: ImportSessionIdParamSchema }) id: string,
    @Query({ schema: ImportSessionQuerySchema }) query: ImportSessionQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<HistoryImportSession> {
    return this.imports.get(id, query, admin.regionScope);
  }

  @Post(':importId/apply')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Применить загрузку прошлой волны',
    description: HISTORY_DOCS.apply,
  })
  @ApiOkResponse({
    description:
      'Применено: `status = applied`, `result.history_wave_id` — прошлая волна.',
    standardSchema: HistoryImportSessionSchema,
  })
  @ApiStandardErrors(
    ErrorCode.NOT_FOUND,
    ErrorCode.CONFLICT,
    ErrorCode.IMPORT_HAS_ERRORS,
    ErrorCode.IMPORT_EXPIRED,
    ErrorCode.IMPORT_DISCARDED,
  )
  apply(
    @Param('importId', { schema: ImportSessionIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<HistoryImportSession> {
    return this.imports.apply(id, admin.regionScope, actor);
  }

  @Delete(':importId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Отменить загрузку прошлой волны',
    description: HISTORY_DOCS.discard,
  })
  @ApiNoContentResponse({ description: 'Загрузка отменена.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.IMPORT_ALREADY_APPLIED)
  discard(
    @Param('importId', { schema: ImportSessionIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<void> {
    return this.imports.discard(id, admin.regionScope, actor);
  }
}
