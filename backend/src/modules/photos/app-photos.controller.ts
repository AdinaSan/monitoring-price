import {
  Body,
  HttpCode,
  HttpStatus,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import { AppController } from '../../common/decorators/app-controller.decorator';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import { CurrentOperator } from '../app-auth/app-principal';
import type { AuthenticatedOperator } from '../app-auth/app-sessions.service';
import {
  type PhotoUploadForm,
  PhotoUploadFormSchema,
  type PhotoView,
  PhotoSchema,
} from './dto/photo.dto';
import {
  PHOTO_FILE_FIELD,
  PhotoUploadInterceptor,
} from './photo-upload.interceptor';
import { PhotosService } from './photos.service';

const MULTIPART = 'multipart/form-data';

@AppController('photos', ApiTag.AppRows)
export class AppPhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(PhotoUploadInterceptor)
  @ApiConsumes(MULTIPART)
  @ApiOperation({
    summary: 'Загрузить фото',
    description:
      'Фото ценника или полки (BE-4.04, макеты PhotoCamera, PhotoTag, PhotoUpload): одно фото — к нескольким строкам одного задания. На телефоне фото сжимается до ~1600 px; сервер проверяет, что это изображение, поворачивает по EXIF, убирает метаданные и делает превью. Повтор с тем же `client_photo_id` (офлайн-очередь) не создаёт дубль. После истечения блокировки догрузить фото может тот, кто держал маркет последним, пока маркет не утверждён.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: [PHOTO_FILE_FIELD, 'client_photo_id', 'row_ids'],
      properties: {
        [PHOTO_FILE_FIELD]: {
          type: 'string',
          format: 'binary',
          description:
            'JPEG, PNG или WebP (Mini App сжимает снимок в JPEG перед отправкой).',
        },
        client_photo_id: { type: 'string', format: 'uuid' },
        row_ids: { type: 'string', description: 'Id строк через запятую.' },
        taken_at: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiOkResponse({
    description: 'Фото загружено (или уже было).',
    standardSchema: PhotoSchema,
  })
  @ApiErrorResponse(ErrorCode.PHOTO_FILE_INVALID, {
    description: 'Файл не изображение.',
    details: { reason: 'not_an_image' },
  })
  @ApiErrorResponse(ErrorCode.TASK_NOT_LOCKED_BY_YOU, {
    description: 'Маркет строк взят не мной или уже утверждён.',
    details: { task_id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5b10' },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.PAYLOAD_TOO_LARGE)
  upload(
    @UploadedFile() file: { buffer: Buffer } | undefined,
    @Body({ schema: PhotoUploadFormSchema }) form: PhotoUploadForm,
    @CurrentOperator() operator: AuthenticatedOperator,
  ): Promise<PhotoView> {
    if (file === undefined) {
      throw new DomainException(ErrorCode.PHOTO_FILE_INVALID, {
        reason: 'file_missing',
      });
    }
    return this.photos.upload(operator.operatorId, file.buffer, form);
  }
}
