import type { AdminApi } from "../admin-api";
import type { HistoryWave } from "../types";
import { importGoneError, importHasErrorsError } from "./basket-errors";
import { seedId } from "./common";
import { HTTP, mockError, notFoundError } from "./errors";
import { historyCompetitors, historyFileIssues, simulateHistoryRows } from "./history-import-sim";
import { historyCounts, viewHistoryImport } from "./history-views";
import { competitorsOf, itemsOf } from "./indexes-seed";
import type { MockHistoryImport } from "./indexes-state";
import { requireIndexes, requireBasket, type IndexesWorld } from "./indexes-world";
import { assertFile } from "./import-file-guard";
import { MOCK_TEMPLATE_NAMES, mockTemplateFile } from "./import-template";
import { isoWeekOf } from "./iso-week";
import type { LocationState } from "./locations-state";
import { inScope, regionNotAllowed, requireAccess } from "./monitoring-scope";
import { permissionsOf } from "./permissions";

type HistoryHandlers = Pick<
  AdminApi,
  | "listHistoryWaves"
  | "deleteHistoryWave"
  | "downloadHistoryImportTemplate"
  | "uploadHistoryImport"
  | "getHistoryImport"
  | "applyHistoryImport"
  | "discardHistoryImport"
>;

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const ERROR_MARK = "error";
const K_IMPORT = 82;
const K_HISTORY_NEW = 83;
const DEFAULT_PAGING = { page: 1, pageSize: 20, filter: "all" } as const;

function weekTakenError(reason: "history_wave_exists" | "collected_wave_exists") {
  return mockError(
    HTTP.conflict,
    "CONFLICT",
    {
      ru: "На этой неделе у корзины уже есть сбор.",
      uz: "Bu haftada savatning yiğişi allaqaçon bor.",
      en: "The basket already has a collection this week.",
    },
    { reason },
  );
}

/** Сегодняшняя дата по местным часам, как её считает форма (не UTC: ночью они расходятся). */
function localToday(now: number): string {
  const date = new Date(now);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function futureDateError() {
  return mockError(
    HTTP.unprocessable,
    "VALIDATION_FAILED",
    {
      ru: "Дата сбора не может быть позже сегодняшней.",
      uz: "Yiğiş sanasi bugundan keyin bölişi mumkin emas.",
      en: "The collection date cannot be later than today.",
    },
    { fields: [{ path: "wave_date", code: "too_big", message: "wave_date" }] },
  );
}

/** Прошлые волны из Excel: список, удаление и загрузка файла (проверка → отчёт → применение). */
export function createHistoryHandlers(
  world: IndexesWorld,
  locations: LocationState,
): HistoryHandlers {
  const { ctx, state } = world;
  const manager = () => requireAccess(ctx, "settings.manage");
  const withVolume = () => permissionsOf(manager().role).includes("purchase_price.view");
  const findImport = (id: string): MockHistoryImport => {
    const user = manager();
    const found = state.imports.find((item) => item.id === id);
    if (!found) throw notFoundError();
    if (!inScope(user, found.regionId)) throw regionNotAllowed();
    return found;
  };
  const chainsOf = (basketCode: string) =>
    competitorsOf(basketCode).flatMap((id) => {
      const chain = locations.chains.find((item) => item.id === id);
      return chain ? [{ id, name: chain.name }] : [];
    });

  return {
    listHistoryWaves: async (query) => {
      await ctx.pause();
      const user = requireIndexes(world, query.region_id);
      const items = state.history.filter(
        (wave) =>
          inScope(user, wave.region_id) &&
          (query.region_id === undefined || wave.region_id === query.region_id) &&
          (query.basket_id === undefined || wave.basket_id === query.basket_id),
      );
      return { items };
    },
    deleteHistoryWave: async (id) => {
      await ctx.pause();
      const user = manager();
      const found = state.history.find((wave) => wave.id === id);
      if (!found) throw notFoundError();
      if (!inScope(user, found.region_id)) throw regionNotAllowed();
      state.history = state.history.filter((wave) => wave.id !== id);
      state.rows.delete(id);
    },
    downloadHistoryImportTemplate: async () => {
      await ctx.pause();
      manager();
      return mockTemplateFile(MOCK_TEMPLATE_NAMES.history);
    },
    uploadHistoryImport: async ({ file, basket_id, region_id, wave_date }) => {
      await ctx.pause();
      const user = manager();
      const basket = requireBasket(world, basket_id);
      if (!inScope(user, region_id)) throw regionNotAllowed();
      if (wave_date > localToday(ctx.now())) throw futureDateError();
      assertFile(file);
      const week = isoWeekOf(wave_date);
      const sameWeek = (wave: { iso_year: number; number: number }) =>
        wave.iso_year === week.isoYear && wave.number === week.number;
      if (
        state.history.some(
          (w) => w.basket_id === basket_id && w.region_id === region_id && sameWeek(w),
        )
      ) {
        throw weekTakenError("history_wave_exists");
      }
      if (basket.waves.some(sameWeek)) throw weekTakenError("collected_wave_exists");
      const competitors = historyCompetitors(chainsOf(basket.code));
      const { unknown, issues } = historyFileIssues();
      const id = seedId(K_IMPORT, state.imports.length + 1);
      const record: MockHistoryImport = {
        id,
        status: "draft",
        fileName: file.name,
        fileSize: file.size,
        basketId: basket_id,
        regionId: region_id,
        waveDate: wave_date,
        isoYear: week.isoYear,
        number: week.number,
        createdAt: new Date(ctx.now()).toISOString(),
        expiresAt: new Date(ctx.now() + SESSION_TTL_MS).toISOString(),
        appliedAt: null,
        rows: simulateHistoryRows(
          itemsOf(basket),
          competitors,
          file.name.toLowerCase().includes(ERROR_MARK),
          id,
        ),
        fileIssues: issues,
        competitors,
        unknownCompetitors: unknown,
        result: null,
      };
      state.imports.push(record);
      return viewHistoryImport(
        record,
        withVolume(),
        "all",
        DEFAULT_PAGING.page,
        DEFAULT_PAGING.pageSize,
      );
    },
    getHistoryImport: async (importId, { page, pageSize, filter }) => {
      await ctx.pause();
      const record = findImport(importId);
      if (record.status === "discarded") throw importGoneError("IMPORT_DISCARDED");
      return viewHistoryImport(record, withVolume(), filter, page, pageSize);
    },
    applyHistoryImport: async (importId) => {
      await ctx.pause();
      const record = findImport(importId);
      if (record.status === "discarded") throw importGoneError("IMPORT_DISCARDED");
      if (record.status === "draft") {
        if (historyCounts(record).errors_total > 0) throw importHasErrorsError();
        const wave: HistoryWave = {
          id: seedId(K_HISTORY_NEW, state.history.length + state.imports.length),
          basket_id: record.basketId,
          region_id: record.regionId,
          iso_year: record.isoYear,
          number: record.number,
          starts_at: `${record.waveDate}T00:00:00+05:00`,
          file_name: record.fileName,
          created_at: new Date(ctx.now()).toISOString(),
        };
        state.history = [wave, ...state.history];
        const loaded = record.rows.filter((row) => row.skuId !== null);
        const prices = loaded.flatMap((row) => row.prices);
        record.status = "applied";
        record.appliedAt = wave.created_at;
        record.result = {
          history_wave_id: wave.id,
          skus: loaded.length,
          prices_found: prices.filter((item) => item.price !== null).length,
          prices_total: prices.length,
        };
      }
      return viewHistoryImport(
        record,
        withVolume(),
        "all",
        DEFAULT_PAGING.page,
        DEFAULT_PAGING.pageSize,
      );
    },
    discardHistoryImport: async (importId) => {
      await ctx.pause();
      const record = findImport(importId);
      if (record.status === "draft") record.status = "discarded";
    },
  };
}
