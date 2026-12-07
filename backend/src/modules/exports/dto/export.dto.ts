import { z } from 'zod';
import { ExportStatus, PhotoLinkMode } from '../../../common/enums';

const Id = z.uuid();

/** Параметры выгрузки, как они хранятся в `export_jobs.params`. */
export const ExportParamsSchema = z.object({
  wave_id: Id,
  /** Регионы выгрузки; null — все регионы, доступные автору. */
  region_ids: z.array(Id).nullable(),
  include_details: z.boolean(),
  include_summary: z.boolean(),
  /** Закупочная цена в колонке K: у автора есть право `purchase_price.view`. */
  include_purchase: z.boolean(),
});

export type ExportParams = z.infer<typeof ExportParamsSchema>;

export const CreateExportSchema = z
  .object({
    wave_id: Id.meta({
      description: 'Волна.',
      example: '019a8d2e-4c10-7f00-8000-000000000049',
    }),
    region_ids: z.array(Id).max(100).optional().meta({
      description:
        'Только эти регионы (в пределах своих). Не передано — все свои регионы.',
    }),
    draft: z.boolean().default(false).meta({
      description:
        'false (по умолчанию) — только утверждённые маркеты (официальный PI); true — все внесённые цены с пометкой «черновик» на листе.',
      example: false,
    }),
    photo_link_mode: z
      .enum(PhotoLinkMode)
      .default(PhotoLinkMode.AdminOnly)
      .meta({
        description:
          '`admin_only` — ссылки на фото открываются только после входа в админку; `temporary` — открываются без входа, срок — параметр `export_temporary_link_ttl_days` (30 дней), можно отозвать.',
        example: PhotoLinkMode.AdminOnly,
      }),
    include_details: z.boolean().default(true).meta({
      description:
        'Лист «Детали»: аналоги, промо, базары, отклонение от нашей цены.',
      example: true,
    }),
    include_summary: z.boolean().default(true).meta({
      description:
        'Лист «Сводка»: PI и метрики по конкурентам из «Метрик и формул».',
      example: true,
    }),
  })
  .meta({ id: 'CreateExportRequest' });

export type CreateExport = z.infer<typeof CreateExportSchema>;

export const ExportJobSchema = z
  .object({
    id: Id,
    status: z.enum(ExportStatus).meta({
      description:
        '`queued` — в очереди; `running` — собирается; `completed` — файл готов; `failed` — ошибка (можно повторить).',
      example: ExportStatus.Completed,
    }),
    wave_id: Id.meta({ description: 'Волна.' }),
    region_ids: z
      .array(Id)
      .nullable()
      .meta({ description: 'Регионы; null — все доступные автору.' }),
    is_draft: z
      .boolean()
      .meta({ description: 'Черновик: в выгрузке и неутверждённые маркеты.' }),
    include_details: z.boolean(),
    include_summary: z.boolean(),
    photo_link_mode: z.enum(PhotoLinkMode),
    file_name: z.string().nullable().meta({
      description: 'Имя файла; null — ещё не готов.',
      example: 'KVI_2026-W51.xlsx',
    }),
    error_message: z
      .string()
      .nullable()
      .meta({ description: 'Текст ошибки для `failed`.' }),
    attempts: z
      .int()
      .min(0)
      .meta({ description: 'Сколько раз запускалась сборка.' }),
    created_at: z.iso.datetime({ offset: true }),
    started_at: z.iso.datetime({ offset: true }).nullable(),
    finished_at: z.iso.datetime({ offset: true }).nullable(),
    created_by: z
      .object({ id: Id, full_name: z.string() })
      .meta({ description: 'Автор.' }),
    links_revoked_at: z.iso.datetime({ offset: true }).nullable().meta({
      description:
        'Когда временные ссылки на фото отозваны досрочно; null — действуют до срока.',
    }),
  })
  .meta({ id: 'ExportJob', description: 'Выгрузка xlsx.' });

export type ExportJobDto = z.infer<typeof ExportJobSchema>;

export const ExportJobListSchema = z
  .object({
    items: z.array(ExportJobSchema).meta({ description: 'Новые первыми.' }),
  })
  .meta({ id: 'ExportJobList' });

export const ExportIdParamSchema = z.uuid().meta({ description: 'Выгрузка.' });
export const PhotoLinkTokenSchema = z
  .string()
  .min(20)
  .max(100)
  .meta({ description: 'Токен временной ссылки.' });
