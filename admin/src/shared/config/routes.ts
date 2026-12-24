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
  settingsBasket: "/settings/baskets/:id",
  settingsBasketImport: "/settings/baskets/:id/import",
  settingsSkus: "/settings/skus",
  settingsSkusImport: "/settings/skus/import",
  settingsLocations: "/settings/locations",
  /** Загрузка «Цены и продажи» — одного файла на все корзины. */
  settingsSkuPricingImport: "/settings/locations/prices-import",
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

/** Параметры адреса «Проверки»: сбор и маркет (задание), чтобы ссылка открывала нужный маркет. */
export const REVIEW_PARAM = { wave: "wave", market: "market" } as const;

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

/** «Наши магазины» внутри «Маркеты и регионы». */
export const ourStoresTabPath = `${ROUTES.settingsLocations}?tab=ours`;

/** «Индексы» на вкладке прошлых волн. */
export const indexesHistoryPath = `${ROUTES.indexes}?tab=history`;

/** Статья раздела «Обучение». */
export const helpPath = (slug: string): string => `${ROUTES.help}/${slug}`;
