import type { AdminApi } from "../admin-api";
import type { ReviewRow, ReviewStore, RowHistoryItem } from "../types-review";
import type { BasketsState } from "./baskets-state";
import { requireUser, type MockContext } from "./context";
import { forbiddenError, HTTP, mockError, notFoundError } from "./errors";
import { CONFLICT_MESSAGES, conflict, stateOf, VERSION_MESSAGES } from "./review-errors";
import {
  acceptBlock,
  approveBlock,
  returnBlock,
  rowCounts,
  sendBlock,
  statusAfterAccept,
  statusAfterReturn,
  type RowBlock,
} from "./review-rules";
import { seedReviewMarkets, type MockReviewMarket } from "./review-seed";

/** Остались ли товары, которые оператор не отметил: для них нужно согласие офиса (Q-68). */
const hasNotMarked = (market: MockReviewMarket) => rowCounts(market).not_marked > 0;

type ReviewHandlers = Pick<
  AdminApi,
  | "listReviewStores"
  | "listReviewRows"
  | "getRowHistory"
  | "acceptRow"
  | "returnRow"
  | "thankRow"
  | "acceptRows"
  | "sendToApproval"
  | "approveStore"
>;

/** «Проверка» в памяти мока: правила как на сервере (версии, передача, четыре глаза, регионы). */
export function createReviewHandlers(ctx: MockContext, baskets: BasketsState): ReviewHandlers {
  const byWave = new Map<string, MockReviewMarket[]>();

  const user = (permission: "review.view" | "review.edit" | "review.approve") => {
    const record = requireUser(ctx);
    const allowed =
      record.user.role === "super" ||
      (permission === "review.approve"
        ? record.user.role === "approver"
        : record.user.role === "manager") ||
      (permission === "review.view" && record.user.role === "approver");
    if (!allowed) throw forbiddenError([permission]);
    return record.user;
  };
  const visible = (market: MockReviewMarket, userRecord: ReturnType<typeof user>) =>
    userRecord.all_regions || userRecord.regions.some((region) => region.id === market.regionId);
  const marketsOf = (waveId: string) => {
    let markets = byWave.get(waveId);
    if (!markets) {
      const index = baskets.baskets.flatMap((b) => b.waves).findIndex((w) => w.id === waveId);
      markets = seedReviewMarkets(waveId, Math.max(index, 0));
      byWave.set(waveId, markets);
    }
    return markets;
  };
  const allMarkets = () => [...byWave.values()].flat();
  const market = (taskId: string, userRecord: ReturnType<typeof user>) => {
    const found = allMarkets().find((item) => item.taskId === taskId);
    if (!found) throw notFoundError();
    if (!visible(found, userRecord)) throw forbiddenError();
    return found;
  };
  const locate = (rowId: string, userRecord: ReturnType<typeof user>) => {
    for (const item of allMarkets()) {
      const row = item.rows.find((candidate) => candidate.id === rowId);
      if (row) {
        if (!visible(item, userRecord)) throw forbiddenError();
        return { market: item, row };
      }
    }
    throw notFoundError();
  };
  const raise = (block: RowBlock | null) => {
    if (block !== null) throw conflict(block);
  };
  const event = (
    userRecord: ReturnType<typeof user>,
    row: ReviewRow,
    action: RowHistoryItem["action"],
    extra: Partial<RowHistoryItem> = {},
  ): RowHistoryItem => ({
    id: ctx.nextId(),
    created_at: new Date(ctx.now()).toISOString(),
    action,
    source: "admin",
    actor: { id: userRecord.id, full_name: userRecord.full_name, role: userRecord.role },
    old_value: null,
    new_value: { status: row.status, shelf_price: row.shelf_price },
    comment: null,
    reason: null,
    row_version: row.version,
    ...extra,
  });
  const record = (target: MockReviewMarket, rowId: string, item: RowHistoryItem) => {
    target.history.set(rowId, [...(target.history.get(rowId) ?? []), item]);
  };
  const accept = (
    rowId: string,
    version: number,
    body: { shelf_price?: number | null; comment?: string | null },
  ) => {
    const userRecord = user("review.edit");
    const { market: target, row } = locate(rowId, userRecord);
    if (row.version !== version) {
      throw mockError(HTTP.conflict, "ROW_VERSION_CONFLICT", VERSION_MESSAGES, {
        row: stateOf(target, row),
      });
    }
    raise(acceptBlock(target, row.status));
    const edited = body.shelf_price != null && body.shelf_price !== row.shelf_price;
    row.shelf_price = body.shelf_price ?? row.shelf_price;
    // Как на сервере: отклонение считается от прошлой цены заново.
    if (edited && row.previous_price !== null && row.shelf_price !== null) {
      row.deviation_percent =
        Math.round(((row.shelf_price - row.previous_price) / row.previous_price) * 1000) / 10;
    }
    row.status = "office_checked";
    row.version += 1;
    row.reviewed_at = new Date(ctx.now()).toISOString();
    target.reviewerIds.add(userRecord.id);
    if (edited) record(target, rowId, event(userRecord, row, "edit"));
    record(target, rowId, event(userRecord, row, "accept", { comment: body.comment ?? null }));
    target.status = statusAfterAccept(target);
    target.version += 1;
    return stateOf(target, row);
  };

  return {
    listReviewStores: async (query) => {
      await ctx.pause();
      const userRecord = user("review.view");
      return marketsOf(query.wave_id)
        .filter((item) => visible(item, userRecord))
        .filter((item) => query.status === undefined || item.status === query.status)
        .filter((item) => query.region_id === undefined || item.regionId === query.region_id)
        .map((item): ReviewStore => {
          const counts = rowCounts(item);
          return {
            task_id: item.taskId,
            version: item.version,
            wave_number: "2026-W49",
            store: {
              id: item.storeId,
              name: item.storeName,
              chain_name: item.chainName,
              kind: item.kind,
            },
            region_id: item.regionId,
            status: item.status,
            operator: item.operator,
            collected_at: item.collectedAt,
            sent_to_approval_at: item.sentAt,
            sent_to_approval_by: item.sentBy,
            approved_at: item.approvedAt,
            rows: { total: item.rows.length, ...counts },
            send_block: sendBlock(item),
            approve_block: approveBlock(item, userRecord.id, userRecord.role === "super"),
          };
        });
    },
    listReviewRows: async (taskId, filter) => {
      await ctx.pause();
      const target = market(taskId, user("review.view"));
      // Как ответ сервера — новые объекты: иначе кэш запросов не заметил бы изменения строк.
      return structuredClone(target.rows).filter((row) => {
        if (filter === "warnings") return row.warnings.length > 0;
        if (filter === "not_checked")
          return ["entered", "actual", "attention"].includes(row.status);
        if (filter === "rework") return row.status === "rework";
        return true;
      });
    },
    getRowHistory: async (rowId) => {
      await ctx.pause();
      const { market: target } = locate(rowId, user("review.view"));
      return { row_id: rowId, items: target.history.get(rowId) ?? [] };
    },
    acceptRow: async (rowId, body) => {
      await ctx.pause();
      return accept(rowId, body.version, body);
    },
    returnRow: async (rowId, body) => {
      await ctx.pause();
      const userRecord = user("review.edit");
      const { market: target, row } = locate(rowId, userRecord);
      if (row.version !== body.version) {
        throw mockError(HTTP.conflict, "ROW_VERSION_CONFLICT", VERSION_MESSAGES, {
          row: stateOf(target, row),
        });
      }
      raise(returnBlock(target, row.status));
      row.status = "rework";
      row.version += 1;
      target.reviewerIds.add(userRecord.id);
      record(
        target,
        rowId,
        event(userRecord, row, "return", { comment: body.comment ?? null, reason: body.reason }),
      );
      target.status = statusAfterReturn(target.status);
      target.version += 1;
      return stateOf(target, row);
    },
    thankRow: async (rowId, body) => {
      await ctx.pause();
      const userRecord = user("review.edit");
      const { market: target, row } = locate(rowId, userRecord);
      if (row.status === "not_marked") throw conflict("row_not_marked");
      record(target, rowId, event(userRecord, row, "thanks", { comment: body.comment ?? null }));
      return stateOf(target, row);
    },
    acceptRows: async (body) => {
      await ctx.pause();
      const results = body.items.map((item) => {
        try {
          const row = accept(item.row_id, item.version, {});
          return { row_id: item.row_id, outcome: "accepted" as const, reason: null, row };
        } catch (error) {
          const details = error instanceof Error && "details" in error ? error.details : null;
          const reason =
            details !== null &&
            typeof details === "object" &&
            "reason" in details &&
            typeof details.reason === "string"
              ? details.reason
              : null;
          return reason === null
            ? { row_id: item.row_id, outcome: "conflict" as const, reason: null, row: null }
            : { row_id: item.row_id, outcome: "skipped" as const, reason, row: null };
        }
      });
      return { results };
    },
    sendToApproval: async (taskId, version, acceptNotMarked) => {
      await ctx.pause();
      const userRecord = user("review.edit");
      const target = market(taskId, userRecord);
      if (target.version !== version) throw conflict("task_version");
      const block = sendBlock(target);
      if (block !== null) throw conflict(block);
      if (hasNotMarked(target) && acceptNotMarked !== true) throw conflict("rows_not_marked");
      target.sentAt = new Date(ctx.now()).toISOString();
      target.sentBy = { id: userRecord.id, full_name: userRecord.full_name };
      target.version += 1;
    },
    approveStore: async (taskId, version, acceptNotMarked) => {
      await ctx.pause();
      const userRecord = user("review.approve");
      const target = market(taskId, userRecord);
      if (target.version !== version) throw conflict("task_version");
      const exempt = userRecord.role === "super";
      const block = approveBlock(target, userRecord.id, exempt);
      if (block === "four_eyes") {
        throw mockError(HTTP.forbidden, "FORBIDDEN", CONFLICT_MESSAGES, { reason: block });
      }
      if (block !== null) throw conflict(block);
      if (target.sentAt === null) {
        if (hasNotMarked(target) && acceptNotMarked !== true) throw conflict("rows_not_marked");
        target.sentAt = new Date(ctx.now()).toISOString();
        target.sentBy = { id: userRecord.id, full_name: userRecord.full_name };
      }
      target.status = "approved";
      target.approvedAt = new Date(ctx.now()).toISOString();
      target.version += 1;
    },
  };
}
