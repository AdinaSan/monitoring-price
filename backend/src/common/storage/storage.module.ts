import { Global, Module } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { FileStorage } from './file-storage';
import { LocalFileStorage } from './local-file-storage';

/** Глобальное хранилище файлов (`FileStorage`); реализация — локальный диск в `STORAGE_DIR`. */
@Global()
@Module({
  providers: [
    {
      provide: FileStorage,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) =>
        new LocalFileStorage(config.get('STORAGE_DIR')),
    },
  ],
  exports: [FileStorage],
})
export class StorageModule {}
