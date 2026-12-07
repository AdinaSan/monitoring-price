import { Module } from '@nestjs/common';
import { AppPhotosController } from './app-photos.controller';
import { FilesController } from './files.controller';
import { PhotoLinks } from './photo-links';
import { PhotoRetentionRepository } from './photo-retention.repository';
import { PhotoRetentionService } from './photo-retention.service';
import { PhotosRepository } from './photos.repository';
import { PhotosService } from './photos.service';

/** Фото (BE-4.04, BE-4.05, BE-4.10): загрузка оператором, превью, подписанные ссылки, срок хранения. */
@Module({
  controllers: [AppPhotosController, FilesController],
  providers: [
    PhotosRepository,
    PhotosService,
    PhotoLinks,
    PhotoRetentionRepository,
    PhotoRetentionService,
  ],
  exports: [PhotosRepository, PhotoLinks, PhotoRetentionService],
})
export class PhotosModule {}
