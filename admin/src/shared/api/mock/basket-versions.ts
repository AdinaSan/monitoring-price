import type { LocationState } from "./locations-state";
import { addDays } from "@/shared/lib/iso-date";
import type { AdminApi } from "../admin-api";
import type { Wave } from "../types";
import { basketArchivedError, basketNoActiveVersionError } from "./basket-errors";
import { compareVersions } from "./basket-compare";
import type { BasketsState, MockBasket } from "./baskets-state";
import { activeVersion, canSeeCommercial, viewVersion, viewVersionItem } from "./baskets-views";
import { matchesText, paginate, seedId } from "./common";
import { requireSuper, requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { isoWeek, previewNextWave } from "./next-wave";

type VersionHandlers = Pick<
  AdminApi,
  | "listBasketVersions"
  | "getBasketVersion"
  | "compareBasketVersions"
  | "getNextWave"
  | "listNextWaves"
  | "generateWave"
  | "updateWave"
  | "listWaves"
>;

const K_GENERATED_WAVE = 35;
const FRESH_TASKS = 24;
const GENERATED_DAYS = 3;
const MANUAL_REPEAT_WINDOW_MS = 10_000;

/** Последний день сбора включительно → момент закрытия: полночь следующего дня. */
const endsAfter = (lastDay: string): string => `${addDays(lastDay, 1)}T00:00:00+05:00`;

/** Версии корзины, сравнение, предпросмотр следующей волны и ручное создание волны. */
export function createVersionHandlers(
  ctx: MockContext,
  state: BasketsState,
  locations: LocationState,
): VersionHandlers {
  const find = (id: string): MockBasket => {
    const found = state.baskets.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const findVersion = (row: MockBasket, versionId: string) => {
    const found = row.versions.find((item) => item.version.id === versionId);
    if (!found) throw notFoundError();
    return found;
  };

  return {
    listBasketVersions: async (id, page, pageSize) => {
      await ctx.pause();
      requireUser(ctx);
      const commercial = canSeeCommercial(ctx);
      const sorted = [...find(id).versions].sort((a, b) => b.version.version - a.version.version);
      return paginate(
        sorted.map((item) => viewVersion(item, commercial)),
        page,
        pageSize,
      );
    },
    getBasketVersion: async (id, versionId, query) => {
      await ctx.pause();
      requireUser(ctx);
      const commercial = canSeeCommercial(ctx);
      const found = findVersion(find(id), versionId);
      const items = found.items
        .map((item, index) => viewVersionItem(item, index, commercial))
        .filter((item) => matchesText(query.q, item.sku.code, item.sku.name));
      const { items: page, meta } = paginate(items, query.page, query.page_size);
      return { version: viewVersion(found, commercial), items: page, meta };
    },
    compareBasketVersions: async (id, fromId, toId) => {
      await ctx.pause();
      requireUser(ctx);
      const row = find(id);
      return compareVersions(
        findVersion(row, fromId),
        findVersion(row, toId),
        canSeeCommercial(ctx),
      );
    },
    getNextWave: async (id) => {
      await ctx.pause();
      requireUser(ctx);
      return previewNextWave(find(id), locations);
    },
    listNextWaves: async (basketIds) => {
      await ctx.pause();
      requireUser(ctx);
      return state.baskets
        .filter((row) => basketIds.length === 0 || basketIds.includes(row.id))
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((row) => previewNextWave(row, locations));
    },
    generateWave: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(id);
      if (row.archivedAt !== null) throw basketArchivedError();
      const active = activeVersion(row);
      if (!active) throw basketNoActiveVersionError();
      const preview = previewNextWave(row, locations);
      const startedAt = new Date(ctx.now()).toISOString();
      const { year, week } = isoWeek(new Date(`${startedAt.slice(0, 10)}T00:00:00Z`));
      // Как на сервере (Q-61): каждый запуск — новый сбор; повтор за 10 секунд возвращает уже созданный.
      const repeated = row.waves.find(
        (item) => Math.abs(ctx.now() - Date.parse(item.starts_at)) < MANUAL_REPEAT_WINDOW_MS,
      );
      if (repeated) {
        return { created: false, wave: { ...repeated, competitors: [] } };
      }
      const wave: Wave = {
        id: seedId(K_GENERATED_WAVE, row.waves.length + 1),
        basket: { id: row.id, code: row.code, name: row.name },
        basket_version: { id: active.version.id, version: active.version.version },
        iso_year: year,
        number: week,
        starts_at: startedAt,
        ends_at: body.end_date
          ? endsAfter(body.end_date)
          : (preview.ends_at ?? new Date(ctx.now() + GENERATED_DAYS * 86_400_000).toISOString()),
        weights_frozen_at: new Date(ctx.now()).toISOString(),
        status: "active",
        close_reason: null,
        closed_at: null,
        closed_by: null,
        counts: {
          total: FRESH_TASKS,
          not_started: FRESH_TASKS,
          in_progress: 0,
          collected: 0,
          rework: 0,
          approved: 0,
          not_collected: 0,
        },
        unapproved: FRESH_TASKS,
      };
      row.waves.unshift(wave);
      return { created: true, wave: { ...wave, competitors: [] } };
    },
    updateWave: async (id, body) => {
      await ctx.pause();
      requireUser(ctx);
      const wave = state.baskets.flatMap((item) => item.waves).find((item) => item.id === id);
      if (!wave) throw notFoundError();
      wave.ends_at = endsAfter(body.end_date);
      return wave;
    },
    listWaves: async (query) => {
      await ctx.pause();
      requireUser(ctx);
      const found = state.baskets
        .filter((item) => !query.basket_id || item.id === query.basket_id)
        .flatMap((item) => item.waves)
        .filter((item) => !query.status || item.status === query.status);
      return paginate(found, query.page, query.page_size);
    },
  };
}
