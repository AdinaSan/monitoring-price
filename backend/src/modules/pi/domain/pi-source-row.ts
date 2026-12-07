import type {
  ChainKind,
  MarketStatus,
  PromoIndexRule,
  RowAvailability,
  RowStatus,
  StoreRole,
} from '../../../common/enums';

/** Правило типа промо строки (Параметры → Типы промо). */
export interface PiPromoRule {
  indexRule: PromoIndexRule;
  /** N в «N+M»: оплачиваемых штук; null — не «N+M». */
  paidQty: number | null;
  /** M в «N+M»: бесплатных штук. */
  freeQty: number | null;
}

/**
 * Строка сбора со всем, что нужно для расчёта PI (BE-5.07): цены оператора, правило промо,
 * наша цена (уже выбранная: зональный → опорный → РЦ корзины) и вес SKU.
 */
export interface PiSourceRow {
  rowId: string;
  taskId: string;
  marketStatus: MarketStatus;
  chainId: string;
  chainKind: ChainKind;
  storeId: string;
  storeRole: StoreRole;
  regionId: string;
  skuId: string;
  categoryId: string | null;
  kmNumber: number | null;
  rowStatus: RowStatus;
  availability: RowAvailability | null;
  shelfPrice: number | null;
  regularPrice: number | null;
  cardPrice: number | null;
  isPromo: boolean;
  promo: PiPromoRule | null;
  pricePerOurPack: number | null;
  isBazaarRange: boolean;
  bazaarAvgPrice: number | null;
  ourPrice: number | null;
  salesQty: number;
  purchasePrice: number | null;
}
