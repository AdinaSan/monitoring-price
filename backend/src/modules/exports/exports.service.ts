import { Injectable } from '@nestjs/common';
import { ExportStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { FileStorage } from '../../common/storage/file-storage';
import { Clock } from '../../common/time/clock';
import type { AdminPrincipal } from '../access/admin-principal';
import { Permission } from '../access/permission.enum';
import {
  type CreateExport,
  type ExportJobDto,
  ExportParamsSchema,
} from './dto/export.dto';
import { ExportDataRepository } from './export-data.repository';
import {
  type ExportJobRecord,
  ExportJobsRepository,
} from './export-jobs.repository';
import { ExportReadinessService } from './export-readiness.service';
import { ExportProcessor, fileNameOf } from './export.processor';

/** Причина 409 `CONFLICT`: повторить можно только упавшую выгрузку, скачать — готовую. */
export enum ExportConflict {
  NotFailed = 'not_failed',
  NotReady = 'not_ready',
}

/**
 * Выгрузки xlsx (BE-5.10, BE-5.11): создание в пределах своих регионов, история (своя; у суперадмина —
 * все), скачивание, «Повторить», досрочный отзыв временных ссылок на фото.
 */
@Injectable()
export class ExportsService {
  constructor(
    private readonly jobs: ExportJobsRepository,
    private readonly data: ExportDataRepository,
    private readonly processor: ExportProcessor,
    private readonly readiness: ExportReadinessService,
    private readonly storage: FileStorage,
    private readonly clock: Clock,
  ) {}

  async create(
    request: CreateExport,
    admin: AdminPrincipal,
  ): Promise<ExportJobDto> {
    if ((await this.data.wave(request.wave_id)) === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const regionIds = this.readiness.regionsOf(request.region_ids, admin);
    await this.readiness.assertNotEmpty(
      request.wave_id,
      regionIds,
      request.draft,
    );
    const job = await this.jobs.create({
      params: ExportParamsSchema.parse({
        wave_id: request.wave_id,
        region_ids: regionIds,
        include_details: request.include_details,
        include_summary: request.include_summary,
        include_purchase: admin.permissions.has(Permission.PurchasePriceView),
      }),
      isDraft: request.draft,
      photoLinkMode: request.photo_link_mode,
      createdBy: admin.userId,
      now: this.clock.now(),
    });
    this.processor.kick(job.id);
    return this.get(job.id, admin);
  }

  async list(admin: AdminPrincipal): Promise<ExportJobDto[]> {
    const rows = await this.jobs.list(seesAll(admin) ? null : admin.userId);
    return rows.map(({ job, authorName }) => toDto(job, authorName));
  }

  async get(id: string, admin: AdminPrincipal): Promise<ExportJobDto> {
    const found = await this.visible(id, admin);
    return toDto(found.job, found.authorName);
  }

  async download(
    id: string,
    admin: AdminPrincipal,
  ): Promise<{ fileName: string; data: Buffer }> {
    const { job } = await this.visible(id, admin);
    if (job.status !== ExportStatus.Completed || job.fileKey === null) {
      throw new DomainException(ErrorCode.CONFLICT, {
        reason: ExportConflict.NotReady,
      });
    }
    const data = await this.storage.get(job.fileKey);
    if (data === null) throw new DomainException(ErrorCode.GONE);
    return { fileName: fileNameOf(job.fileKey), data };
  }

  async retry(id: string, admin: AdminPrincipal): Promise<ExportJobDto> {
    const { job } = await this.visible(id, admin);
    if (job.status === ExportStatus.Failed) {
      const params = ExportParamsSchema.parse(job.params);
      await this.readiness.assertNotEmpty(
        params.wave_id,
        params.region_ids,
        job.isDraft,
      );
    }
    if (!(await this.jobs.requeue(id, admin.userId, this.clock.now()))) {
      throw new DomainException(ErrorCode.CONFLICT, {
        reason: ExportConflict.NotFailed,
      });
    }
    this.processor.kick(id);
    return this.get(id, admin);
  }

  async revokeLinks(id: string, admin: AdminPrincipal): Promise<ExportJobDto> {
    await this.visible(id, admin);
    await this.jobs.revokeLinks(id, admin.userId, this.clock.now());
    return this.get(id, admin);
  }

  private async visible(id: string, admin: AdminPrincipal) {
    const found = await this.jobs.find(id);
    if (found === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    if (!seesAll(admin) && found.job.createdBy !== admin.userId) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    return found;
  }
}

/** Все выгрузки видит суперадмин (право управлять сотрудниками), остальные — свои. */
function seesAll(admin: AdminPrincipal): boolean {
  return admin.permissions.has(Permission.UsersManage);
}

function toDto(job: ExportJobRecord, authorName: string): ExportJobDto {
  const params = ExportParamsSchema.parse(job.params);
  return {
    id: job.id,
    status: job.status,
    wave_id: params.wave_id,
    region_ids: params.region_ids,
    is_draft: job.isDraft,
    include_details: params.include_details,
    include_summary: params.include_summary,
    photo_link_mode: job.photoLinkMode,
    file_name: job.fileKey === null ? null : fileNameOf(job.fileKey),
    error_message: job.errorMessage,
    attempts: job.attempts,
    created_at: job.createdAt.toISOString(),
    started_at: job.startedAt?.toISOString() ?? null,
    finished_at: job.finishedAt?.toISOString() ?? null,
    created_by: { id: job.createdBy, full_name: authorName },
    links_revoked_at: job.linksRevokedAt?.toISOString() ?? null,
  };
}
