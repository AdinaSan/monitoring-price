import type { AdminApi } from "../admin-api";
import type { BasketImportUpload } from "../types";
import {
  basketArchivedError,
  importGoneError,
  importHasErrorsError,
  importOutdatedError,
} from "./basket-errors";
import type { BasketsState, MockBasket, MockImport } from "./baskets-state";
import { MOCK_TODAY } from "./baskets-state";
import { activeVersion, canSeeCommercial } from "./baskets-views";
import { MOCK_NOW_ISO } from "./common";
import { requireSuper, type MockContext } from "./context";
import { notFoundError } from "./errors";
import {
  headerPeriodIssue,
  HEADER_PERIOD,
  simulateBasketRows,
  simulateSkuRows,
  skuFileIssues,
} from "./import-simulation";
import { applyImportedVersion } from "./import-apply";
import { assertFile } from "./import-file-guard";
import { countsOf, viewBasketImport, viewSkuImport } from "./import-views";
import { MOCK_TEMPLATE_NAMES, mockTemplateFile } from "./import-template";
import { seedId } from "./common";

type ImportHandlers = Pick<
  AdminApi,
  | "downloadSkuImportTemplate"
  | "downloadBasketImportTemplate"
  | "uploadSkuImport"
  | "getSkuImport"
  | "applySkuImport"
  | "discardSkuImport"
  | "uploadBasketImport"
  | "getBasketImport"
  | "applyBasketImport"
  | "discardBasketImport"
>;

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const ERROR_MARK = "error";
const OUTDATED_MARK = "outdated";
const K_IMPORT = 36;

/** Загрузки xlsx в памяти: имя файла с «error» даёт отчёт с ошибками, с «outdated» — `IMPORT_OUTDATED` при применении. */
export function createImportHandlers(ctx: MockContext, state: BasketsState): ImportHandlers {
  const findBasket = (id: string): MockBasket => {
    const found = state.baskets.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const findImport = (
    id: string,
    kind: MockImport["kind"],
    basketId: string | null,
  ): MockImport => {
    const found = state.imports.find(
      (item) => item.id === id && item.kind === kind && item.basketId === basketId,
    );
    if (!found) throw notFoundError();
    if (found.status === "expired") throw importGoneError("IMPORT_EXPIRED");
    return found;
  };
  const create = (
    partial: Omit<
      MockImport,
      | "id"
      | "createdAt"
      | "expiresAt"
      | "status"
      | "appliedAt"
      | "resultVersionId"
      | "supersededVersionId"
    >,
  ): MockImport => {
    const record: MockImport = {
      ...partial,
      id: seedId(K_IMPORT, state.imports.length + 1),
      status: "draft",
      createdAt: new Date(ctx.now()).toISOString(),
      expiresAt: new Date(ctx.now() + SESSION_TTL_MS).toISOString(),
      appliedAt: null,
      resultVersionId: null,
      supersededVersionId: null,
    };
    state.imports.push(record);
    return record;
  };
  /** Общая часть применения: повтор безопасен, отменённая и с ошибками — отказ. */
  const guardApply = (record: MockImport): boolean => {
    if (record.status === "applied") return false;
    if (record.status === "discarded") throw importGoneError("IMPORT_DISCARDED");
    if (countsOf(record).errors_total > 0) throw importHasErrorsError();
    if (record.outdated) throw importOutdatedError({ reason: "active_version_changed" });
    return true;
  };
  const discard = (record: MockImport) => {
    if (record.status === "applied") return;
    record.status = "discarded";
  };
  const defaultPaging = { page: 1, pageSize: 20, filter: "all" } as const;

  return {
    downloadSkuImportTemplate: async () => {
      await ctx.pause();
      requireSuper(ctx);
      return mockTemplateFile(MOCK_TEMPLATE_NAMES.sku);
    },
    downloadBasketImportTemplate: async () => {
      await ctx.pause();
      requireSuper(ctx);
      return mockTemplateFile(MOCK_TEMPLATE_NAMES.basket);
    },
    uploadSkuImport: async (file) => {
      await ctx.pause();
      requireSuper(ctx);
      assertFile(file);
      const withErrors = file.name.toLowerCase().includes(ERROR_MARK);
      const record = create({
        kind: "sku_catalog",
        basketId: null,
        fileName: file.name,
        fileSize: file.size,
        validFrom: MOCK_TODAY,
        salesPeriod: { from: null, to: null, source: null },
        rows: simulateSkuRows(withErrors),
        fileIssues: skuFileIssues(),
        outdated: file.name.toLowerCase().includes(OUTDATED_MARK),
      });
      return viewSkuImport(record, "all", defaultPaging.page, defaultPaging.pageSize);
    },
    getSkuImport: async (importId, { page, pageSize, filter }) => {
      await ctx.pause();
      requireSuper(ctx);
      return viewSkuImport(findImport(importId, "sku_catalog", null), filter, page, pageSize);
    },
    applySkuImport: async (importId) => {
      await ctx.pause();
      requireSuper(ctx);
      const record = findImport(importId, "sku_catalog", null);
      if (guardApply(record)) {
        record.status = "applied";
        record.appliedAt = MOCK_NOW_ISO;
      }
      return viewSkuImport(record, "all", defaultPaging.page, defaultPaging.pageSize);
    },
    discardSkuImport: async (importId) => {
      await ctx.pause();
      requireSuper(ctx);
      discard(findImport(importId, "sku_catalog", null));
    },
    uploadBasketImport: async (basketId, upload: BasketImportUpload) => {
      await ctx.pause();
      requireSuper(ctx);
      const basket = findBasket(basketId);
      if (basket.archivedAt !== null) throw basketArchivedError();
      assertFile(upload.file);
      const fromForm =
        upload.sales_period_from !== undefined || upload.sales_period_to !== undefined;
      const record = create({
        kind: "basket_version",
        basketId,
        fileName: upload.file.name,
        fileSize: upload.file.size,
        validFrom: upload.valid_from,
        salesPeriod: fromForm
          ? {
              from: upload.sales_period_from ?? null,
              to: upload.sales_period_to ?? null,
              source: "form",
            }
          : { from: HEADER_PERIOD.from, to: HEADER_PERIOD.to, source: "file_header" },
        rows: simulateBasketRows(
          upload.file.name.toLowerCase().includes(ERROR_MARK),
          activeVersion(basket)?.items ?? [],
        ),
        fileIssues: fromForm ? [] : [headerPeriodIssue()],
        outdated: upload.file.name.toLowerCase().includes(OUTDATED_MARK),
      });
      return viewBasketImport(
        record,
        basket,
        canSeeCommercial(ctx),
        "all",
        defaultPaging.page,
        defaultPaging.pageSize,
      );
    },
    getBasketImport: async (basketId, importId, { page, pageSize, filter }) => {
      await ctx.pause();
      requireSuper(ctx);
      const basket = findBasket(basketId);
      const record = findImport(importId, "basket_version", basketId);
      return viewBasketImport(record, basket, canSeeCommercial(ctx), filter, page, pageSize);
    },
    applyBasketImport: async (basketId, importId) => {
      await ctx.pause();
      requireSuper(ctx);
      const basket = findBasket(basketId);
      const record = findImport(importId, "basket_version", basketId);
      if (guardApply(record)) {
        applyImportedVersion(record, basket);
        record.status = "applied";
        record.appliedAt = MOCK_NOW_ISO;
      }
      return viewBasketImport(
        record,
        basket,
        canSeeCommercial(ctx),
        "all",
        defaultPaging.page,
        defaultPaging.pageSize,
      );
    },
    discardBasketImport: async (basketId, importId) => {
      await ctx.pause();
      requireSuper(ctx);
      findBasket(basketId);
      discard(findImport(importId, "basket_version", basketId));
    },
  };
}
