import { Module } from '@nestjs/common';
import { MetricsModule } from '../metrics/metrics.module';
import { PhotosModule } from '../photos/photos.module';
import { PiModule } from '../pi/pi.module';
import { WaveWeeksModule } from '../wave-weeks/wave-weeks.module';
import { PhotoCollageRepository } from './photo-collage.repository';
import { PhotoCollageService } from './photo-collage.service';
import { PhotoFeedController } from './photo-feed.controller';
import { PhotoFeedRepository } from './photo-feed.repository';
import { PhotoFeedService } from './photo-feed.service';

/** Раздел «Фото» админки (BE-5.12): лента с фильтрами и коллаж по SKU. */
@Module({
  imports: [PhotosModule, PiModule, MetricsModule, WaveWeeksModule],
  controllers: [PhotoFeedController],
  providers: [
    PhotoFeedRepository,
    PhotoFeedService,
    PhotoCollageRepository,
    PhotoCollageService,
  ],
})
export class PhotoFeedModule {}
