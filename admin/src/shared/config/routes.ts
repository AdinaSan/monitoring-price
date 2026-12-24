/** Пути админки. Страницы и ссылки берут адреса отсюда, а не пишут строки руками. */
export const ROUTES = {
  dashboard: "/",
  /** «Добавить виджет» — каталог виджетов дашборда (макет Widgets). */
  widgets: "/widgets",
  review: "/review",
  photos: "/photos",
  export: "/export",
  indexes: "/indexes",
  indexesHistoryImport: "/indexes/history/import",
  operators: "/operators",
  operator: "/operators/:id",
  settings: "/settings",
  settingsBaskets: "/settings/baskets",
  /** Мастер «Что → Где → Кто → Когда». */
  settingsBasketNew: "/settings/baskets/new",
  settingsBasket: "/settings/baskets/:id",
  settingsBasketImport: "/settings/baskets/:id/import",
  settingsSkus: "/settings/skus",
  settingsSkusImport: "/settings/skus/import",
  settingsCompetitors: "/settings/competitors",
  settingsCompetitorsImport: "/settings/competitors/import",
  settingsOurStores: "/settings/our-stores",
  /** Загрузка «Цены и продажи» — одного файла на все корзины. */
  settingsSkuPricingImport: "/settings/our-stores/import",
  settingsRegions: "/settings/regions",
  /** Прежний экран «Маркеты и регионы»: перенаправляет на новые разделы по `?tab=`. */
  settingsLocations: "/settings/locations",
  settingsParameters: "/settings/parameters",
  settingsMetrics: "/settings/metrics",
  settingsRoles: "/settings/roles",
  settingsBot: "/settings/bot",
  login: "/login",
  profile: "/profile",
  help: "/help",
  helpArticle: "/help/:slug",
  noAccess: "/no-access",
  notFound: "*",
} as const;

export type RoutePath = (typeof ROUTES)[keyof typeof ROUTES];

/** Профиль оператора. */
export const operatorPath = (id: string): string => `${ROUTES.operators}/${id}`;

/** Параметры адреса «Проверки»: сбор, маркет (задание) и шаг, чтобы ссылка открывала нужное место. */
export const REVIEW_PARAM = { wave: "wave", market: "market", step: "step" } as const;

/** Адрес «Проверки» с открытым сбором и, если задан, маркетом (заданием) в нём. */
export function reviewPath(waveId: string, taskId?: string): string {
  const params = new URLSearchParams({ [REVIEW_PARAM.wave]: waveId });
  if (taskId !== undefined) params.set(REVIEW_PARAM.market, taskId);
  return `${ROUTES.review}?${params.toString()}`;
}

/** Операторы внутри «Настройки → Роли». */
export const operatorsTabPath = `${ROUTES.settingsRoles}?tab=operators`;

/** Адрес корзины и экрана загрузки её версии. */
export const basketPath = (id: string): string => `${ROUTES.settingsBaskets}/${id}`;
export const basketImportPath = (id: string): string => `${basketPath(id)}/import`;

/** «Индексы» на вкладке прошлых волн. */
export const indexesHistoryPath = `${ROUTES.indexes}?tab=history`;

/** Статья раздела «Обучение». */
export const helpPath = (slug: string): string => `${ROUTES.help}/${slug}`;

/** Параметр адреса справочника SKU: открыть карточку этого товара. */
export const SKU_PARAM = "sku";
export const skuPath = (id: string): string =>
  `${ROUTES.settingsSkus}?${new URLSearchParams({ [SKU_PARAM]: id }).toString()}`;

/** Параметр адреса «Конкурентов»: начальный поиск — по названию сети, базара или маркета. */
export const COMPETITOR_PARAM = "q";
export const competitorPath = (name: string): string =>
  `${ROUTES.settingsCompetitors}?${new URLSearchParams({ [COMPETITOR_PARAM]: name }).toString()}`;
