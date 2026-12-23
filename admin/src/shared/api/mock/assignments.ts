import type { AdminApi } from "../admin-api";
import type { Operator, StoreAssignment, WaveTask } from "../types";
import type { BasketsState } from "./baskets-state";
import { MOCK_NOW_ISO, paginate } from "./common";
import type { MockContext } from "./context";
import { HTTP, mockError, notFoundError } from "./errors";
import { findCity, regionOf, type LocationState, type StoreRow } from "./locations-state";
import { inScope, requireOperatorsPermission } from "./operators-helpers";

type AssignmentHandlers = Pick<
  AdminApi,
  | "listStoreAssignments"
  | "putStoreAssignment"
  | "deleteStoreAssignment"
  | "listWaveTasks"
  | "assignTask"
  | "unassignTask"
>;

/** Сколько строк в задании мок-волны. */
const MOCK_ROWS_TOTAL = 120;

interface TaskOverride {
  operatorId: string | null;
}

/**
 * Назначения в dev-моке: постоянные «маркет → оператор» в памяти; задания активных волн строятся
 * из маркетов мока (маркет × волна), разовое назначение перекрывает постоянное.
 */
export function createAssignmentHandlers(
  ctx: MockContext,
  baskets: BasketsState,
  locations: LocationState,
): AssignmentHandlers {
  const permanent = new Map<string, { id: string; operatorId: string; createdAt: string }>();
  const overrides = new Map<string, TaskOverride>();

  const storeById = (id: string): StoreRow => {
    const store = locations.stores.find((item) => item.id === id);
    if (!store) throw notFoundError();
    return store;
  };
  const regionOfStore = (store: StoreRow) => {
    const city = findCity(locations, store.cityId);
    const region = city ? regionOf(locations, city) : undefined;
    if (!region) throw notFoundError();
    return {
      id: region.id,
      name_ru: region.name_ru,
      name_uz: region.name_uz,
      name_en: region.name_en,
    };
  };
  const operatorById = (id: string): Operator | undefined =>
    ctx.operators.find((item) => item.operator.id === id)?.operator;
  const chainOf = (store: StoreRow) => {
    const chain = locations.chains.find((item) => item.id === store.chainId);
    return { id: store.chainId, name: chain?.name ?? "", kind: chain?.kind ?? "chain" };
  };

  const notEligible = (reason: string) =>
    mockError(
      HTTP.unprocessable,
      "ASSIGNMENT_OPERATOR_NOT_ELIGIBLE",
      {
        ru: "Этого оператора нельзя назначить на маркет.",
        uz: "Bu operatorni dökonga biriktirib bölmaydi.",
        en: "This operator cannot be assigned to the market.",
      },
      { reason },
    );
  const assertEligible = (operatorId: string, store: StoreRow) => {
    const operator = operatorById(operatorId);
    if (!operator) throw notEligible("not_operator");
    if (operator.status === "disabled") throw notEligible("disabled");
    const storeRegion = regionOfStore(store).id;
    if (!operator.regions.some((region) => region.id === storeRegion)) {
      throw notEligible("other_region");
    }
  };

  const viewAssignment = (storeId: string): StoreAssignment | null => {
    const row = permanent.get(storeId);
    const operator = row ? operatorById(row.operatorId) : undefined;
    if (!row || !operator) return null;
    const store = storeById(storeId);
    return {
      id: row.id,
      store: { id: store.id, name: store.name, chain: chainOf(store) },
      region: regionOfStore(store),
      operator: { id: operator.id, full_name: operator.full_name, status: operator.status },
      created_at: row.createdAt,
    };
  };

  const activeWaveIds = () =>
    new Set(
      baskets.baskets
        .flatMap((item) => item.waves)
        .filter((wave) => wave.status === "active")
        .map((wave) => wave.id),
    );

  const taskOf = (waveId: string, store: StoreRow): WaveTask => {
    const id = `${waveId}:${store.id}`;
    const override = overrides.get(id);
    const permanentOperator = permanent.get(store.id)?.operatorId ?? null;
    const operatorId = override ? override.operatorId : permanentOperator;
    const operator = operatorId ? operatorById(operatorId) : undefined;
    return {
      id,
      store: { id: store.id, name: store.name, address: store.address, chain: chainOf(store) },
      region: regionOfStore(store),
      operator: operator ? { id: operator.id, full_name: operator.full_name } : null,
      assignment_kind: operator ? (override ? "one_time" : "permanent") : null,
      status: "not_started",
      rows_total: MOCK_ROWS_TOTAL,
      rows_marked: 0,
      started_at: null,
      collected_at: null,
      approved_at: null,
      version: 1,
    };
  };

  const taskById = (taskId: string) => {
    const [waveId = "", storeId = ""] = taskId.split(":");
    if (!activeWaveIds().has(waveId)) throw notFoundError();
    return { waveId, store: storeById(storeId) };
  };

  return {
    listStoreAssignments: async (query) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "view");
      const items = [...permanent.keys()]
        .map(viewAssignment)
        .filter((item): item is StoreAssignment => item !== null)
        .filter((item) => inScope(ctx, item.region))
        .filter((item) => !query.operator_id || item.operator.id === query.operator_id)
        .filter((item) => !query.region_id || item.region.id === query.region_id);
      return paginate(items, query.page, query.page_size);
    },
    putStoreAssignment: async (storeId, body) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "manage");
      const store = storeById(storeId);
      assertEligible(body.operator_id, store);
      permanent.set(storeId, {
        id: permanent.get(storeId)?.id ?? ctx.nextId(),
        operatorId: body.operator_id,
        createdAt: MOCK_NOW_ISO,
      });
      return {
        assignment: viewAssignment(storeId),
        applied_to_tasks: body.apply_to_active_waves ? activeWaveIds().size : 0,
      };
    },
    deleteStoreAssignment: async (storeId, applyToActiveWaves) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "manage");
      storeById(storeId);
      permanent.delete(storeId);
      return { assignment: null, applied_to_tasks: applyToActiveWaves ? activeWaveIds().size : 0 };
    },
    listWaveTasks: async (waveId, query) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "view");
      if (!activeWaveIds().has(waveId)) return paginate([], query.page, query.page_size);
      const items = locations.stores
        .filter((store) => store.archivedAt === null)
        .map((store) => taskOf(waveId, store))
        .filter((task) => inScope(ctx, task.region))
        .filter((task) => !query.region_id || task.region.id === query.region_id)
        .filter((task) => !query.operator_id || task.operator?.id === query.operator_id)
        .filter((task) => query.unassigned !== "true" || task.operator === null);
      return paginate(items, query.page, query.page_size);
    },
    assignTask: async (taskId, operatorId) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "manage");
      const { waveId, store } = taskById(taskId);
      assertEligible(operatorId, store);
      overrides.set(taskId, { operatorId });
      const task = taskOf(waveId, store);
      return {
        task_id: task.id,
        wave_id: waveId,
        store_id: store.id,
        status: task.status,
        operator: task.operator,
        assignment_kind: task.assignment_kind,
        version: task.version,
      };
    },
    unassignTask: async (taskId) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "manage");
      const { waveId, store } = taskById(taskId);
      overrides.set(taskId, { operatorId: null });
      const task = taskOf(waveId, store);
      return {
        task_id: task.id,
        wave_id: waveId,
        store_id: store.id,
        status: task.status,
        operator: null,
        assignment_kind: null,
        version: task.version,
      };
    },
  };
}
