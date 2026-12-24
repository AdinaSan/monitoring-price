import type { AdminApi } from "../admin-api";
import type { CompetitorImportResult, CompetitorImportSession, ImportRowFilter } from "../types";
import { importGoneError, importHasErrorsError } from "./basket-errors";
import { paginate, seedId } from "./common";
import {
  COMPETITOR_COLUMNS,
  planCompetitorFile,
  type PlannedCompetitorRow,
} from "./competitors-import-plan";
import { requireSuper, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { assertFile } from "./import-file-guard";
import { MOCK_TEMPLATE_NAMES, mockTemplateFile } from "./import-template";
import { countsOf } from "./import-views";
import { findCity, type LocationState } from "./locations-state";
import { insertStore } from "./store-checks";

type CompetitorImportHandlers = Pick<
  AdminApi,
  | "downloadCompetitorsImportTemplate"
  | "uploadCompetitorsImport"
  | "getCompetitorsImport"
  | "applyCompetitorsImport"
  | "discardCompetitorsImport"
>;

interface ImportRecord {
  id: string;
  status: CompetitorImportSession["status"];
  fileName: string;
  fileSize: number;
  createdAt: string;
  expiresAt: string;
  appliedAt: string | null;
  rows: PlannedCompetitorRow[];
  result: CompetitorImportResult | null;
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const K_IMPORT = 38;
const DEFAULT_PAGE_SIZE = 20;
const ERROR_MARK = "error";
const ROW_STATUS = { errors: "error", warnings: "warning" } as const;

/** Загрузка конкурентов в памяти: образец файла сверяется со справочниками мока, «error» в имени — строки с ошибками. */
export function createCompetitorImportHandlers(
  ctx: MockContext,
  state: LocationState,
): CompetitorImportHandlers {
  const records: ImportRecord[] = [];
  const find = (id: string): ImportRecord => {
    const found = records.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const planOf = (rows: readonly PlannedCompetitorRow[]): CompetitorImportSession["plan"] => {
    const created = rows.filter((row) => row.action === "create");
    const isNew = (name: string) => !state.chains.some((chain) => chain.name === name);
    const names = [...new Set(created.map((row) => row.sample.competitor))].filter(isNew);
    const cityIds = [...new Set(created.flatMap((row) => row.cityId ?? []))];
    return {
      new_competitors: names.map((name) => ({
        name,
        kind: created.find((row) => row.sample.competitor === name)?.sample.kind ?? "chain",
      })),
      new_stores: created.length,
      new_stores_by_city: cityIds.map((id) => {
        const city = findCity(state, id);
        return {
          city_id: id,
          city_name_ru: city?.nameRu ?? "",
          city_name_uz: city?.nameUz ?? "",
          city_name_en: city?.nameEn ?? "",
          stores: created.filter((row) => row.cityId === id).length,
        };
      }),
      unchanged_stores: rows.filter((row) => row.action === "unchanged").length,
    };
  };
  const view = (
    record: ImportRecord,
    filter: ImportRowFilter = "all",
    page = 1,
    pageSize = DEFAULT_PAGE_SIZE,
  ): CompetitorImportSession => {
    const counts = countsOf({ rows: record.rows, fileIssues: [] });
    const wanted = record.rows.filter(
      (row) => filter === "all" || row.status === ROW_STATUS[filter],
    );
    const { items, meta } = paginate(wanted, page, pageSize);
    return {
      id: record.id,
      kind: "competitors",
      status: record.status,
      can_apply: record.status === "draft" && counts.errors_total === 0,
      file_name: record.fileName,
      file_size: record.fileSize,
      sheet_name: "Конкуренты",
      header_row: 1,
      counts,
      columns: COMPETITOR_COLUMNS,
      file_issues: [],
      created_at: record.createdAt,
      expires_at: record.expiresAt,
      applied_at: record.appliedAt,
      plan: planOf(record.rows),
      result: record.result,
      rows: {
        filter,
        meta,
        items: items.map(({ rowNumber, action, status, issues, sample }) => ({
          row_number: rowNumber,
          key: sample.store,
          action,
          status,
          issues,
          values: {
            competitor: sample.competitor,
            kind: sample.kind,
            city: sample.city,
            store: sample.store,
            address: sample.address,
            our_store_code: sample.ourStoreCode,
          },
        })),
      },
    };
  };
  const write = (record: ImportRecord): CompetitorImportResult => {
    let competitorsCreated = 0;
    const created = record.rows.filter((row) => row.action === "create");
    for (const { sample, cityId } of created) {
      let chain = state.chains.find((item) => item.name === sample.competitor);
      if (!chain) {
        const { competitor: name, kind } = sample;
        chain = { id: ctx.nextId(), name, kind, pricesDiffer: false, archivedAt: null };
        state.chains.push(chain);
        competitorsCreated += 1;
      }
      insertStore(state, ctx.nextId(), {
        chainId: chain.id,
        cityId: cityId ?? "",
        name: sample.store,
        address: sample.address ?? "",
        ourStoreId: state.ourStores.find((item) => item.code === sample.ourStoreCode)?.id ?? null,
      });
    }
    return {
      competitors_created: competitorsCreated,
      stores_created: created.length,
      unchanged: record.rows.length - created.length,
    };
  };

  return {
    downloadCompetitorsImportTemplate: async () => {
      await ctx.pause();
      requireSuper(ctx);
      return mockTemplateFile(MOCK_TEMPLATE_NAMES.competitor);
    },
    uploadCompetitorsImport: async (file) => {
      await ctx.pause();
      requireSuper(ctx);
      assertFile(file);
      const record: ImportRecord = {
        id: seedId(K_IMPORT, records.length + 1),
        status: "draft",
        fileName: file.name,
        fileSize: file.size,
        createdAt: new Date(ctx.now()).toISOString(),
        expiresAt: new Date(ctx.now() + SESSION_TTL_MS).toISOString(),
        appliedAt: null,
        rows: planCompetitorFile(state, file.name.toLowerCase().includes(ERROR_MARK)),
        result: null,
      };
      records.push(record);
      return view(record);
    },
    getCompetitorsImport: async (importId, { page, pageSize, filter }) => {
      await ctx.pause();
      requireSuper(ctx);
      return view(find(importId), filter, page, pageSize);
    },
    applyCompetitorsImport: async (importId) => {
      await ctx.pause();
      requireSuper(ctx);
      const record = find(importId);
      if (record.status === "applied") return view(record);
      if (record.status === "discarded") throw importGoneError("IMPORT_DISCARDED");
      if (countsOf({ rows: record.rows, fileIssues: [] }).errors_total > 0) {
        throw importHasErrorsError();
      }
      record.result = write(record);
      record.status = "applied";
      record.appliedAt = new Date(ctx.now()).toISOString();
      return view(record);
    },
    discardCompetitorsImport: async (importId) => {
      await ctx.pause();
      requireSuper(ctx);
      const record = find(importId);
      if (record.status === "draft") record.status = "discarded";
    },
  };
}
