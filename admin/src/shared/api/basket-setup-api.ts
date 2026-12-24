import type { Basket } from "./types-baskets";
import type {
  BasketChosenSku,
  BasketCompositionRequest,
  BasketCompositionState,
  CompositionCounts,
  SetupBasketRequest,
  SkuCodesFileResult,
} from "./types-basket-setup";

/**
 * Мастер корзины и состав из справочника (`settings.manage`). Корзина по набору или списку
 * собирается из справочника SKU и файла «Цены и продажи» при сохранении и перед каждым сбором.
 */
export interface BasketSetupApi {
  /** `POST /admin/baskets/setup`: корзина целиком из мастера, одной транзакцией; код — из названия. */
  setupBasket: (body: SetupBasketRequest) => Promise<Basket>;
  /** `POST /admin/baskets/composition/preview`: сколько SKU войдёт и чего им не хватает. */
  previewComposition: (body: BasketCompositionRequest) => Promise<CompositionCounts>;
  /** `POST /admin/baskets/composition/skus-file`: SKU по кодам из xlsx с колонкой «Сап код»; ничего не сохраняет. */
  readSkuCodesFile: (file: File) => Promise<SkuCodesFileResult>;
  /** `GET /admin/baskets/{id}/composition`: источник состава и что изменится в следующем сборе. */
  getBasketComposition: (id: string) => Promise<BasketCompositionState>;
  /** `PUT /admin/baskets/{id}/composition`: сменить источник; версия собирается сразу. */
  putBasketComposition: (
    id: string,
    body: BasketCompositionRequest,
  ) => Promise<BasketCompositionState>;
  /** `POST /admin/baskets/{id}/composition/refresh`: собрать версию сейчас. */
  refreshBasketComposition: (id: string) => Promise<BasketCompositionState>;
  /** `GET /admin/baskets/{id}/composition/skus`: свой список SKU в порядке выбора. */
  listBasketChosenSkus: (id: string) => Promise<BasketChosenSku[]>;
}
