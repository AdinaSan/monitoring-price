import { reportError } from '../../common/monitoring/error-reporting';
import { Injectable, Logger } from '@nestjs/common';
import { NotificationEvent } from '../../common/enums';
import { FileStorage } from '../../common/storage/file-storage';
import { Clock } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import { AdminLinks } from '../office-mail/admin-links';
import { OfficeMailEnqueuer } from '../office-mail/office-mail.enqueuer';
import { ExportBuilder } from './export-builder.service';
import {
  type ExportJobRecord,
  ExportJobsRepository,
} from './export-jobs.repository';

/** Папка файлов выгрузок в хранилище: `exports/<id>/<имя файла>`. */
export const EXPORTS_FOLDER = 'exports';
/** Экран «Экспорт» в админке — ссылка в письме «Выгрузка готова». */
export const EXPORT_SCREEN_PATH = '/export';
/** Сколько выгрузок из очереди собирать за один тик. */
const DRAIN_LIMIT = 5;

/** Имя файла из ключа хранилища. */
export function fileNameOf(fileKey: string): string {
  return fileKey.slice(fileKey.lastIndexOf('/') + 1);
}

/**
 * Фоновая сборка выгрузок (BE-5.10): сразу после создания (если очередь включена) и в минутном тике.
 * Задачу берёт один инстанс (захват в БД); ошибка — статус `failed` и текст, «Повторить» ставит
 * снова в очередь. Готово — файл в хранилище и письмо «Выгрузка готова» автору.
 */
@Injectable()
export class ExportProcessor {
  private readonly logger = new Logger(ExportProcessor.name);

  constructor(
    private readonly jobs: ExportJobsRepository,
    private readonly builder: ExportBuilder,
    private readonly storage: FileStorage,
    private readonly mail: OfficeMailEnqueuer,
    private readonly links: AdminLinks,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  /** Запустить сборку, не дожидаясь её (ответ API не ждёт файл). */
  kick(jobId: string): void {
    if (!this.config.get('QUEUE_ENABLED')) return;
    setImmediate(() => void this.process(jobId));
  }

  /** Собрать выгрузки из очереди; возвращает, сколько собрано. */
  async drain(): Promise<number> {
    let done = 0;
    while (done < DRAIN_LIMIT && (await this.process(null))) done += 1;
    return done;
  }

  /** `true` — задача взята и обработана (успешно или с ошибкой). */
  async process(jobId: string | null): Promise<boolean> {
    const job = await this.jobs.claim(jobId, this.clock.now());
    if (job === undefined) return false;
    try {
      await this.complete(job);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Export ${job.id} failed: ${message}`);
      reportError(error, { job: 'export', export_id: job.id });
      await this.jobs.fail(job.id, message, this.clock.now());
    }
    return true;
  }

  private async complete(job: ExportJobRecord): Promise<void> {
    const built = await this.builder.build(job);
    const key = `${EXPORTS_FOLDER}/${job.id}/${built.fileName}`;
    await this.storage.put(key, built.file);
    await this.jobs.complete(job.id, key, this.clock.now());
    await this.mail.enqueue({
      event: NotificationEvent.ExportReady,
      scope: { userIds: [job.createdBy] },
      objectKey: job.id,
      values: () => ({
        name: built.fileName,
        link: this.links.to(EXPORT_SCREEN_PATH),
      }),
    });
  }
}
