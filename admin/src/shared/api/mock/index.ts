import type { AdminApi } from "../admin-api";
import { createAssignmentHandlers } from "./assignments";
import { createBasketHandlers } from "./baskets";
import { createBasketOperatorHandlers } from "./basket-operators";
import { createBasketSetupHandlers } from "./basket-setup";
import { createCompositionCatalog } from "./composition-catalog";
import { createVersionHandlers } from "./basket-versions";
import { seedBaskets } from "./baskets-seed";
import { createImportHandlers } from "./imports";
import { createAuthHandlers, SESSION_STORAGE_KEY } from "./auth";
import type { MockContext, MockStorage } from "./context";
import { createCatalogHandlers } from "./catalog";
import { seedCatalog } from "./catalog-state";
import { createSkuPricingHandlers } from "./sku-pricing";
import { createSkuPricingImportHandlers } from "./sku-pricing-imports";
import { seedSkuPricing } from "./sku-pricing-state";
import { createChainHandlers } from "./chains";
import { createCompetitorHandlers } from "./competitors";
import { createCompetitorImportHandlers } from "./competitors-import";
import { createDirectoryHandlers } from "./directory";
import { createLocationHandlers } from "./locations";
import { seedLocations } from "./locations-seed";
import { createMetricHandlers } from "./metrics";
import { createNotificationHandlers } from "./notifications";
import { createOurStoreHandlers } from "./our-stores";
import { createParameterHandlers } from "./parameters";
import { createPromoTypeHandlers } from "./promo-types";
import { createRegionStoreHandlers } from "./region-stores";
import { createReviewHandlers } from "./review";
import { createExportHandlers } from "./exports";
import { createStoreHandlers } from "./stores";
import { createOperatorHandlers } from "./operators";
import { createDashboardHandlers } from "./dashboard";
import { seedMonitoring } from "./monitoring-seed";
import { createOperatorProfileHandlers } from "./operator-profile";
import { createPhotoHandlers } from "./photos";
import { seedOperators } from "./operators-seed";
import { createSessionHandlers } from "./sessions";
import { startSession } from "./sessions-store";
import { seedUsers } from "./seed";
import { createStaffHandlers } from "./staff";
import { createIndexesMock } from "./indexes-mock";
import { createWidgetHandlers } from "./widgets";

import { withScenario } from "./scenarios";

export { MOCK_LOCK_DURATION_MS, MOCK_MAX_ATTEMPTS } from "./auth";
export { MOCK_ACCOUNTS, MOCK_PASSWORD } from "./seed";

/** Имитация задержки сети, мс. */
const MOCK_DELAY_MS = 400;

export interface MockAdminOptions {
  delayMs?: number;
  now?: () => number;
  /** Где держать «сессию» между перезагрузками (по умолчанию localStorage); `null` — только в памяти (тесты). */
  storage?: MockStorage | null;
}

function safeLocalStorage(): MockStorage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function readStoredLogin(storage: MockStorage | null): string | null {
  try {
    return storage?.getItem(SESSION_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

/**
 * Мок API админки в памяти: вход (все исходы контракта), `/me`, сеансы, регионы, матрица, сотрудники офиса и операторы (список с активностью, приглашения, отвязка, журнал доступа, маркеты, статистика и календарь визитов), справочник SKU и категории, наборы, «Цены и продажи», регионы/города/конкуренты/маркеты/пары/наши магазины и их цены, параметры системы и типы промо, метрики и формулы (список, проверка, версии, сброс, предпросмотр), корзины (сроки, операторы, конкуренты, маркеты, версии, сравнение, волны) загрузки xlsx (файл с «error» в имени даёт отчёт с ошибками, с «outdated» — `IMPORT_OUTDATED`), тексты уведомлений и подписки на письма, дашборд (волна, матрица, «Требуют внимания», блокировки), фото (лента, коллаж SKU), каталог и данные виджетов, раскладка дашборда и история промо.
 * Журнал аудита (`/admin/audit`) не мокается: экрана для него пока нет. Данные сбрасываются перезагрузкой вкладки,
 * кроме признака «вошёл» и раскладок дашборда (localStorage). Состояния «первый сбор» и «сборов нет» — `scenarios.ts`.
 */
export function createMockAdminApi(options: MockAdminOptions = {}): AdminApi {
  const delayMs = options.delayMs ?? MOCK_DELAY_MS;
  const storage = options.storage === undefined ? safeLocalStorage() : options.storage;
  let counter = 0;
  const ctx: MockContext = {
    users: seedUsers(),
    operators: seedOperators(),
    sessions: [],
    failures: new Map(),
    currentSessionId: null,
    storage,
    now: options.now ?? Date.now,
    pause: () =>
      delayMs > 0 ? new Promise((resolve) => setTimeout(resolve, delayMs)) : Promise.resolve(),
    nextId: () => {
      counter += 1;
      return `0194a1b2-7c3d-7e8f-9a0b-${String(900_000 + counter).padStart(12, "0")}`;
    },
  };
  const stored = readStoredLogin(storage);
  const restored = ctx.users.find((item) => item.user.login === stored);
  if (restored?.user.status === "active") startSession(ctx, restored.user.id);

  const locations = seedLocations();
  const catalog = seedCatalog();
  const pricing = seedSkuPricing(catalog, locations);
  const baskets = seedBaskets();
  const world = seedMonitoring(baskets, ctx.operators, ctx.now());

  const api: AdminApi = {
    ...createAuthHandlers(ctx),
    ...createSessionHandlers(ctx),
    ...createDirectoryHandlers(ctx),
    ...createStaffHandlers(ctx),
    ...createOperatorHandlers(ctx, world),
    ...createOperatorProfileHandlers(ctx, world),
    ...createCatalogHandlers(ctx, catalog),
    ...createSkuPricingHandlers(ctx, catalog, locations, pricing),
    ...createSkuPricingImportHandlers(ctx, catalog, locations, pricing),
    ...createLocationHandlers(ctx, locations),
    ...createChainHandlers(ctx, locations),
    ...createStoreHandlers(ctx, locations),
    ...createCompetitorHandlers(ctx, locations),
    ...createCompetitorImportHandlers(ctx, locations),
    ...createOurStoreHandlers(ctx, locations),
    ...createParameterHandlers(ctx),
    ...createPromoTypeHandlers(ctx),
    ...createMetricHandlers(ctx, baskets, locations),
    ...createBasketHandlers(ctx, baskets, locations),
    ...createBasketOperatorHandlers(ctx, baskets, locations),
    ...createBasketSetupHandlers(
      ctx,
      baskets,
      locations,
      createCompositionCatalog(catalog, locations, pricing),
    ),
    ...createVersionHandlers(ctx, baskets, locations),
    ...createImportHandlers(ctx, baskets),
    ...createRegionStoreHandlers(ctx, baskets, locations),
    ...createAssignmentHandlers(ctx, baskets, locations),
    ...createNotificationHandlers(ctx),
    ...createReviewHandlers(ctx, baskets),
    ...createExportHandlers(ctx, baskets, world),
    ...createDashboardHandlers(ctx, world),
    ...createPhotoHandlers(ctx, world),
    ...createIndexesMock(ctx, baskets, locations),
    ...createWidgetHandlers(ctx, { world, locations }),
  };
  return withScenario(api, storage);
}
