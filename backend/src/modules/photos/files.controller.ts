import {
  Controller,
  Get,
  Header,
  Param,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import { ApiErrorResponse } from '../../common/decorators/api-error-responses.decorator';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { FileStorage } from '../../common/storage/file-storage';
import { ApiTag } from '../../common/swagger/api-tags';
import { FILES_ROUTE, PhotoLinks, PhotoVariant } from './photo-links';
import { PHOTO_MIME_TYPE } from './photo-processing';
import { PhotosRepository } from './photos.repository';

const SignatureQuerySchema = z.object({
  exp: z.coerce.number().int().positive(),
  sig: z.string().min(1),
});

/**
 * Раздача фото по подписанной ссылке (BE-4.05): без сессии, чтобы `<img>` и WebView Telegram
 * открывали файл; доступ даёт подпись с коротким сроком (`PHOTO_LINK_TTL_SECONDS`).
 */
@ApiTags(ApiTag.AppRows)
@Controller(FILES_ROUTE)
export class FilesController {
  constructor(
    private readonly links: PhotoLinks,
    private readonly repository: PhotosRepository,
    private readonly storage: FileStorage,
  ) {}

  @Get(':id/:variant')
  @Header('Content-Type', PHOTO_MIME_TYPE)
  @Header('Cache-Control', 'private, max-age=600')
  @ApiOperation({
    summary: 'Фото по подписанной ссылке',
    description:
      'Открывает фото или превью по ссылке из `url` / `thumb_url` (поле `photos` строки, ответ загрузки). Подпись неверна или срок истёк — 403 `PHOTO_LINK_INVALID`; файл удалён по сроку хранения — 410 `GONE`.',
  })
  @ApiProduces(PHOTO_MIME_TYPE)
  @ApiOkResponse({
    description: 'JPEG.',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiErrorResponse(ErrorCode.PHOTO_LINK_INVALID, {
    description: 'Подпись неверна или устарела.',
  })
  @ApiErrorResponse(ErrorCode.INTERNAL_ERROR)
  @ApiErrorResponse(ErrorCode.GONE, {
    description: 'Файл удалён по сроку хранения.',
  })
  async file(
    @Param('id', { schema: z.uuid() }) id: string,
    @Param('variant', { schema: z.enum(PhotoVariant) }) variant: PhotoVariant,
    @Query({ schema: SignatureQuerySchema })
    query: z.infer<typeof SignatureQuerySchema>,
  ): Promise<StreamableFile> {
    if (!this.links.verify(id, variant, query.exp, query.sig)) {
      throw new DomainException(ErrorCode.PHOTO_LINK_INVALID);
    }
    const photo = await this.repository.byId(id);
    if (photo === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    const key =
      variant === PhotoVariant.Thumb
        ? (photo.thumbnailKey ?? photo.fileKey)
        : photo.fileKey;
    const data =
      photo.fileDeletedAt === null ? await this.storage.get(key) : null;
    if (data === null) throw new DomainException(ErrorCode.GONE);
    return new StreamableFile(data);
  }
}
