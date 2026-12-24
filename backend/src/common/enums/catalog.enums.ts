/*
 * Перечисления справочников: сети, SKU, промо (ТЗ, разделы 4, 5, 6, 9).
 * Значения совпадают с Postgres-enum в src/database/schema/enums.ts.
 */

/** Вид сети конкурента (ТЗ, раздел 9: chain.kind — магазин или базар). */
export enum ChainKind {
  /** Сеть магазинов (Makro, Havas…). */
  Chain = 'chain',
  /** Базар: оператор может указать диапазон цен мин–макс. */
  Bazaar = 'bazaar',
}

/** Роль маркета в своей сети и регионе (ответ 4.1 отдела ценообразования, Q-43). */
export enum StoreRole {
  /** Основной: его цены идут в PI сети. */
  Primary = 'primary',
  /** Резервный: только для SKU, которых не нашли в основном. */
  Reserve = 'reserve',
}

/** Как собирается резервный маркет (Q-43). */
export enum ReserveMode {
  /** Вся корзина каждую волну, как обычный маркет. */
  Full = 'full',
  /** Только SKU «нет в наличии» у основного; задание появляется, когда основной собран. */
  MissingOnly = 'missing_only',
}

/** Группа категорий для разрезов PI (ТЗ, раздел 6). */
export enum ProductGroup {
  Dry = 'dry',
  NonFood = 'non_food',
  Fresh = 'fresh',
}

/**
 * Набор, в который входит SKU (Q-61): метка в справочнике, по которой собирается состав регулярной
 * корзины. Один SKU может входить в несколько наборов.
 */
export enum SkuSet {
  Kvi = 'kvi',
  Skvi = 'skvi',
  Top = 'top',
  FirstPrice = 'first_price',
}

/** Источник карточки SKU (ТЗ, раздел 9). */
export enum SkuSource {
  /** Синхронизация с SAP (этап 2). */
  Sap = 'sap',
  /** Загрузка справочника из xlsx. */
  Xlsx = 'xlsx',
  /** Добавлен вручную в админке, код вида `M-000001`. */
  Manual = 'manual',
}

/** Единица фасовки (ТЗ, раздел 4: г, кг, мл, л, шт). */
export enum PackUnit {
  Gram = 'g',
  Kilogram = 'kg',
  Milliliter = 'ml',
  Liter = 'l',
  Piece = 'pcs',
}

/** Как тип промо учитывается в PI (ТЗ, разделы 6 и 9: count, separate, exclude). */
export enum PromoIndexRule {
  /** Входит в фактический PI (для N+M — по цене за 1 шт). */
  Count = 'count',
  /** Не входит в основной PI, считается отдельным индексом (цена по карте → «PI по карте»). */
  Separate = 'separate',
  /** Не учитывается в индексе. */
  Exclude = 'exclude',
}

/** Поле, которое оператор вводит для типа промо (Параметры → Типы промо). */
export enum PromoInputField {
  /** Регулярная цена (без акции). */
  RegularPrice = 'regular_price',
  /** Дата «Акция до» с ценника. */
  PromoUntil = 'promo_until',
  /** Размер скидки, %. */
  DiscountPercent = 'discount_percent',
  /** Свободное описание механики (для «Другое»). */
  MechanicNote = 'mechanic_note',
  /** Цена по карте магазина рядом с ценой без карты (Q-44). */
  CardPrice = 'card_price',
}
