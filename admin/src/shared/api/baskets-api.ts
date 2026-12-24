import type {
  Basket,
  BasketCompetitor,
  BasketOperator,
  BasketOperatorsChange,
  BasketOwnerCandidate,
  BasketPage,
  BasketRegionStore,
  BasketStorePage,
  BasketStoresChange,
  BasketStoresQuery,
  BasketStoreSelection,
  BasketsQuery,
  BasketVersionComparison,
  BasketVersionDetail,
  BasketVersionPage,
  CreateBasketRequest,
  GenerateWaveRequest,
  GenerateWaveResult,
  NextWavePreview,
  PutBasketOperatorsRequest,
  PutBasketScheduleRequest,
  UpdateBasketRequest,
  UpdateWaveRequest,
  VersionItemsQuery,
  Wave,
  WavePage,
  WavesQuery,
} from "./types-baskets";

/**
 * Корзины (`Admin · Settings · Baskets`, `· Basket versions`, `Admin · Waves`): запись — `settings.manage`,
 * чтение — все офисные роли. Всё, что меняет корзину, действует со следующей волны (ТЗ §7, правило 5).
 * Ошибки: 404 `NOT_FOUND`, 409 `BASKET_CODE_TAKEN` / `BASKET_ARCHIVED` / `BASKET_NO_ACTIVE_VERSION` /
 * `BASKET_NOTHING_TO_COLLECT`, 422 `VALIDATION_FAILED`.
 */
export interface BasketsApi {
  /** `GET /admin/baskets`: расписание, активная версия, счётчики; `archive=active` по умолчанию. */
  listBaskets: (query: BasketsQuery) => Promise<BasketPage>;
  /** `GET /admin/baskets/owner-candidates` (`settings.manage`): сотрудники офиса для поля «Ответственный». */
  listBasketOwnerCandidates: () => Promise<BasketOwnerCandidate[]>;
  /** `GET /admin/baskets/{id}`. */
  getBasket: (id: string) => Promise<Basket>;
  /** `POST /admin/baskets`: 409 `BASKET_CODE_TAKEN` (`details.field = code`). */
  createBasket: (body: CreateBasketRequest) => Promise<Basket>;
  /** `PATCH /admin/baskets/{id}`: название, описание, ответственный. */
  updateBasket: (id: string, body: UpdateBasketRequest) => Promise<Basket>;
  /** `POST /admin/baskets/{id}/archive`: идемпотентно; созданные волны дособираются. */
  archiveBasket: (id: string) => Promise<Basket>;
  /** `POST /admin/baskets/{id}/restore`. */
  restoreBasket: (id: string) => Promise<Basket>;
  /** `PUT /admin/baskets/{id}/schedule`: заменяет расписание целиком; 409 `BASKET_ARCHIVED`. */
  putBasketSchedule: (id: string, body: PutBasketScheduleRequest) => Promise<Basket>;
  /** `GET /admin/baskets/{id}/competitors`: сети-конкуренты корзины. */
  listBasketCompetitors: (id: string) => Promise<BasketCompetitor[]>;
  /** `POST /admin/baskets/{id}/competitors`: возвращает обновлённый список конкурентов. */
  addBasketCompetitor: (id: string, chainId: string) => Promise<BasketCompetitor[]>;
  /** `DELETE /admin/baskets/{id}/competitors/{chainId}`. */
  removeBasketCompetitor: (id: string, chainId: string) => Promise<void>;
  /** `GET /admin/baskets/{id}/stores`: привязанные маркеты, фильтры по региону и сети. */
  listBasketStores: (id: string, query: BasketStoresQuery) => Promise<BasketStorePage>;
  /** `POST /admin/baskets/{id}/stores`: по списку id или по сети / региону. */
  bindBasketStores: (id: string, selection: BasketStoreSelection) => Promise<BasketStoresChange>;
  /** `POST /admin/baskets/{id}/stores/unbind`. */
  unbindBasketStores: (id: string, selection: BasketStoreSelection) => Promise<BasketStoresChange>;
  /** `GET /admin/baskets/{id}/operators`: кто собирает корзину по умолчанию. */
  listBasketOperators: (id: string) => Promise<BasketOperator[]>;
  /** `PUT /admin/baskets/{id}/operators`: состав целиком; `apply_to_active_waves` — раздать заново и идущую волну. */
  putBasketOperators: (
    id: string,
    body: PutBasketOperatorsRequest,
  ) => Promise<BasketOperatorsChange>;
  /** `GET /admin/baskets/{id}/region-stores`: опорные магазины Korzinka по регионам (где задан). */
  listBasketRegionStores: (id: string) => Promise<BasketRegionStore[]>;
  /** `PUT /admin/baskets/{id}/region-stores/{regionId}`: 422 `STORE_PAIR_REGION_MISMATCH`; возвращает весь список. */
  setBasketRegionStore: (
    id: string,
    regionId: string,
    ourStoreId: string,
  ) => Promise<BasketRegionStore[]>;
  /** `DELETE /admin/baskets/{id}/region-stores/{regionId}`: регион снова сравнивается с РЦ из версии. */
  removeBasketRegionStore: (id: string, regionId: string) => Promise<BasketRegionStore[]>;
  /** `GET /admin/baskets/{id}/versions`: от новых к старым. */
  listBasketVersions: (id: string, page: number, pageSize: number) => Promise<BasketVersionPage>;
  /** `GET /admin/baskets/{id}/versions/{versionId}`: версия и страница состава с поиском `q`. */
  getBasketVersion: (
    id: string,
    versionId: string,
    query: VersionItemsQuery,
  ) => Promise<BasketVersionDetail>;
  /** `GET /admin/baskets/{id}/versions/{fromId}/compare/{toId}`. */
  compareBasketVersions: (
    id: string,
    fromId: string,
    toId: string,
  ) => Promise<BasketVersionComparison>;
  /** `GET /admin/baskets/{id}/next-wave`: когда будет следующая волна и что ей мешает. */
  getNextWave: (id: string) => Promise<NextWavePreview>;
  /** `GET /admin/waves/next?basket_ids=`: следующие волны нескольких корзин одним запросом (для списка корзин). */
  listNextWaves: (basketIds: readonly string[]) => Promise<NextWavePreview[]>;
  /** `POST /admin/baskets/{id}/waves/generate`: идемпотентно, `created = false` — волна уже есть; `end_date` — свой последний день сбора. */
  generateWave: (id: string, body: GenerateWaveRequest) => Promise<GenerateWaveResult>;
  /** `PATCH /admin/waves/{id}`: новый последний день сбора идущей волны; 409 `WAVE_CLOSED`. */
  updateWave: (id: string, body: UpdateWaveRequest) => Promise<Wave>;
  /** `GET /admin/waves?basket_id=`: волны корзины. */
  listWaves: (query: WavesQuery) => Promise<WavePage>;
}
