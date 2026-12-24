import { Injectable } from '@nestjs/common';
import { SkuSource } from '../../common/enums';
import { fieldError } from '../../common/errors/field-errors';
import type { ActorContext } from '../../common/http/actor-context';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { CategoriesRepository } from '../categories/categories.repository';
import type { SkuRowInput } from './dto/sku-row-input.dto';
import {
  type PreparedSkuRow,
  SkuRowAction,
  SkuRowErrorCode,
  type SkuRowReport,
  type SkuUpsertOptions,
  type SkuUpsertResult,
  type SkuWriteHooks,
  type SkuWriteSummary,
} from './sku-bulk.types';
import {
  loadCategoryLookup,
  resolveRowCategory,
  writeCategories,
} from './sku-categories';
import { actionFor, parseSkuRow, splitWrites } from './sku-row-processing';
import { countSetChanges } from './sku-sets';
import { SKU_BULK_CHUNK_SIZE } from './skus.constants';
import { type SkuRow, SkusRepository } from './skus.repository';

/** Изменения состава наборов для аудита: только наборы, которые изменились. */
function setsAuditDiff(prepared: readonly PreparedSkuRow[]) {
  const changed = countSetChanges(
    prepared
      .filter((item) => item.report.action !== SkuRowAction.Invalid)
      .map((item) => item.report.sets),
  ).filter(({ added, removed }) => added + removed > 0);
  return changed.length === 0
    ? {}
    : {
        sets: Object.fromEntries(
          changed.map(({ set, added, removed }) => [set, { added, removed }]),
        ),
      };
}

/**
 * Пакетная работа со справочником для загрузки xlsx (BE-2.04) и синхронизации SAP (этап 2).
 * Вход — простые строки `SkuRowInput`, без HTTP: `validateRows` ничего не пишет и возвращает
 * отчёт по каждой строке, `upsertMany` записывает (создаёт и обновляет по коду) одной транзакцией.
 * Ручные SKU (`M-…`) загрузкой не затрагиваются; архивные — ошибка `sku_archived` (восстановить
 * можно только в админке).
 */
@Injectable()
export class SkuBulkService {
  constructor(
    private readonly repository: SkusRepository,
    private readonly categories: CategoriesRepository,
    private readonly audit: AuditService,
  ) {}

  async validateRows(rows: readonly SkuRowInput[]): Promise<SkuRowReport[]> {
    return (await this.prepare(rows)).map((prepared) => prepared.report);
  }

  async upsertMany(
    rows: readonly SkuRowInput[],
    actor: ActorContext,
    options: SkuUpsertOptions = {},
  ): Promise<SkuUpsertResult> {
    const prepared = await this.prepare(rows);
    const reports = prepared.map((item) => item.report);
    const count = (action: SkuRowAction) =>
      reports.filter((report) => report.action === action).length;
    const invalid = count(SkuRowAction.Invalid);
    const summary = {
      created: count(SkuRowAction.Create),
      updated: count(SkuRowAction.Update),
      unchanged: count(SkuRowAction.Unchanged),
      invalid,
      reports,
    };
    if (invalid > 0 && options.skipInvalid !== true) {
      return { applied: false, ...summary, created: 0, updated: 0 };
    }
    await this.write(prepared, actor, summary, options.transaction);
    return { applied: true, ...summary };
  }

  private async write(
    prepared: readonly PreparedSkuRow[],
    actor: ActorContext,
    summary: SkuWriteSummary,
    hooks: SkuWriteHooks = {},
  ): Promise<void> {
    // Только счётчики: отчёт по строкам в аудит не пишем (до 20 000 строк).
    await this.repository.transaction(async (tx) => {
      await hooks.before?.(tx);
      const createdCategories = await writeCategories(
        this.categories,
        prepared.filter((item) => item.report.action !== SkuRowAction.Invalid),
        actor.actorId,
        tx,
      );
      const counts: SkuWriteSummary = {
        created: summary.created,
        updated: summary.updated,
        unchanged: summary.unchanged,
        ...(createdCategories.size > 0
          ? { categories_created: createdCategories.size }
          : {}),
      };
      const { toCreate, toUpdate } = splitWrites(prepared, createdCategories);
      for (
        let start = 0;
        start < toCreate.length;
        start += SKU_BULK_CHUNK_SIZE
      ) {
        await this.repository.insert(
          toCreate.slice(start, start + SKU_BULK_CHUNK_SIZE),
          tx,
        );
      }
      for (const { id, values } of toUpdate) {
        await this.repository.update(id, values, actor.actorId, tx);
      }
      if (toCreate.length + toUpdate.length > 0) {
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.Skus,
            entityId: null,
            action: AuditAction.Import,
            diff: { ...counts, ...setsAuditDiff(prepared) },
          },
          tx,
        );
      }
      await hooks.after?.(tx, counts);
    });
  }

  private async prepare(
    rows: readonly SkuRowInput[],
  ): Promise<PreparedSkuRow[]> {
    const parsed = rows.map((row, index) => parseSkuRow(row, index));
    const codes = parsed.flatMap((item) => (item.row ? [item.row.code] : []));
    const [existing, categoryLookup] = await Promise.all([
      this.findExisting(codes),
      loadCategoryLookup(
        this.categories,
        parsed.map((item) => item.row),
      ),
    ]);
    const seen = new Map<string, number>();
    return parsed.map((item) => {
      const { row } = item;
      if (row === null) {
        return item;
      }
      const errors = item.report.errors;
      const firstIndex = seen.get(row.code);
      if (firstIndex === undefined) {
        seen.set(row.code, item.report.index);
      } else {
        errors.push(
          fieldError(
            'code',
            `Duplicate code, first used in row ${firstIndex}`,
            SkuRowErrorCode.DuplicateInFile,
          ),
        );
      }
      const { categoryId, newCategoryName, categoryNumber } =
        resolveRowCategory(row, categoryLookup, errors);
      const current = existing.get(row.code) ?? null;
      if (current?.source === SkuSource.Manual) {
        errors.push(
          fieldError(
            'code',
            'Manual SKU cannot be changed by import',
            SkuRowErrorCode.ManualSku,
          ),
        );
      } else if (current?.archivedAt) {
        errors.push(
          fieldError('code', 'SKU is archived', SkuRowErrorCode.SkuArchived),
        );
      }
      const action = actionFor(
        row,
        categoryId,
        current,
        errors,
        newCategoryName !== null,
      );
      const creates = action === SkuRowAction.Invalid ? null : newCategoryName;
      return {
        ...item,
        categoryId,
        newCategoryName: creates,
        categoryNumber,
        existing: current,
        report: {
          ...item.report,
          action,
          newCategory: creates,
          sets: {
            before: current?.sets ?? [],
            after: row.sets ?? current?.sets ?? [],
          },
          packMissing:
            action !== SkuRowAction.Invalid &&
            row.pack_qty == null &&
            (current?.packQty ?? null) === null,
        },
      };
    });
  }

  private async findExisting(
    codes: readonly string[],
  ): Promise<Map<string, SkuRow>> {
    const unique = [...new Set(codes)];
    const result = new Map<string, SkuRow>();
    for (let start = 0; start < unique.length; start += SKU_BULK_CHUNK_SIZE) {
      const chunk = await this.repository.findByCodes(
        unique.slice(start, start + SKU_BULK_CHUNK_SIZE),
      );
      for (const row of chunk) {
        result.set(row.code, row);
      }
    }
    return result;
  }
}
