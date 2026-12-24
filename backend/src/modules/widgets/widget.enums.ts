/**
 * Типы виджетов дашборда (ТЗ §5 «Каталог виджетов», макет Widgets.dc.html). Значение — сегмент
 * пути `GET /admin/widgets/{type}` и тип в раскладке дашборда.
 */
export enum WidgetType {
  /** «История цены SKU» — цена одного SKU по неделям и сетям. */
  SkuPriceHistory = 'sku_price_history',
  /** «Цена SKU по сетям» — текущие цены одной позиции в сетях и на базарах. */
  SkuChainPrices = 'sku_chain_prices',
  /** «Самые подорожавшие» — топ SKU по росту цены к прошлой волне или месяцу. */
  TopRisers = 'top_risers',
  /** «Стоимость корзины» — сумма корзины по волнам. */
  BasketCost = 'basket_cost',
  /** «Цены по категориям» — средний рост цен по категориям. */
  CategoryPrices = 'category_prices',
  /** «Доля промо» — сколько позиций по акции, по сетям. */
  PromoShare = 'promo_share',
  /** «Промо конкурентов по SKU» — когда товар был по акции в каждой сети. */
  CompetitorPromos = 'competitor_promos',
  /** «Сравнение регионов» — стоимость корзины по регионам. */
  RegionComparison = 'region_comparison',
  /** «Покрытие волны» — сколько маркетов собрано и утверждено. */
  WaveCoverage = 'wave_coverage',
  /** «Рейтинг операторов» — кто сколько собрал, как быстро и с каким качеством. */
  OperatorRating = 'operator_rating',
  /** «Где собирали» — визиты операторов по маркетам и регионам. */
  OperatorVisits = 'operator_visits',
  /** «Качество ввода» — возвраты на доработку и ошибки по операторам. */
  InputQuality = 'input_quality',
}

/** Размер на дашборде: узкий, половина, во всю ширину (макет: «Узкий / Половина / Во всю ширину»). */
export enum WidgetSize {
  Narrow = 'narrow',
  Half = 'half',
  Full = 'full',
}

/** Раздел каталога виджетов (фильтр слева в макете). */
export enum WidgetCategory {
  Prices = 'prices',
  Categories = 'categories',
  Geo = 'geo',
  Collection = 'collection',
  Operators = 'operators',
}

/** Фильтр виджета — имя query-параметра его эндпоинта и ключ в `filters` раскладки. */
export enum WidgetFilter {
  RegionId = 'region_id',
  BasketId = 'basket_id',
  SkuId = 'sku_id',
  ChainId = 'chain_id',
  CategoryId = 'category_id',
  /** Волна: `wave_id` или пара `iso_year` + `number`; не задана — последняя. */
  Wave = 'wave',
  /** Последние N недель (`weeks`). */
  Weeks = 'weeks',
  /** С чем сравнивать цену (`compare`). */
  Compare = 'compare',
  /** Сколько позиций показать (`limit`). */
  Limit = 'limit',
  /** Сортировка рейтинга (`sort`). */
  Sort = 'sort',
}

/** С чем сравниваем цену в «Самые подорожавшие» и «Цены по категориям». */
export enum PriceComparison {
  /** Прошлая волна той же корзины. */
  PreviousWave = 'previous_wave',
  /** Волна той же корзины не позже чем за 4 недели до текущей. */
  Month = 'month',
}

/** Сортировка «Рейтинга операторов». */
export enum OperatorRatingSort {
  /** Больше отмеченных строк. */
  Rows = 'rows',
  /** Больше маркетов. */
  Stores = 'stores',
  /** Быстрее: меньше минут на визит. */
  Speed = 'speed',
  /** Качественнее: меньше доля ошибок. */
  Quality = 'quality',
}

/** Почему у виджета нет данных (`empty_reason` ответа): админка показывает причину и следующий шаг. */
export enum WidgetEmptyReason {
  /** Нет сборов, подходящих под фильтры (или их ещё не было). */
  NoCollections = 'no_collections',
  /** Сборы есть, но цены в них ещё не внесены. */
  NoPrices = 'no_prices',
  /** Цены есть, но по выбранному товару, сети или категории — ничего. */
  NoSelectionData = 'no_selection_data',
  /** Не с чем сравнить: нет более раннего сбора той же корзины с ценами. */
  NoEarlierCollection = 'no_earlier_collection',
  /** В двух сборах нет ни одного товара с ценой в одном и том же маркете. */
  NoCommonPrices = 'no_common_prices',
  /** Сравнили, но ничего не подорожало. */
  NoPriceRise = 'no_price_rise',
  /** Операторы ещё не начинали собирать в маркетах. */
  NoVisits = 'no_visits',
}
