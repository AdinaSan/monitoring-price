/** Серьёзность замечания: ошибка блокирует применение файла, предупреждение — нет. */
export enum ImportIssueSeverity {
  Error = 'error',
  Warning = 'warning',
}

/**
 * Коды замечаний по строкам и колонкам загрузки xlsx. Админка показывает текст по коду
 * на языке пользователя (шаблоны RU/UZ/EN — `import-issue-messages.ts`, параметры — `params`).
 */
export enum ImportIssueCode {
  // Ячейка
  ValueRequired = 'value_required',
  InvalidNumber = 'invalid_number',
  InvalidInteger = 'invalid_integer',
  InvalidDate = 'invalid_date',
  MustBePositive = 'must_be_positive',
  MustBeNonNegative = 'must_be_non_negative',
  ValueTooLarge = 'value_too_large',
  ValueTooLong = 'value_too_long',
  InvalidValue = 'invalid_value',
  InvalidCode = 'invalid_code',
  InvalidEan = 'invalid_ean',
  PackIncomplete = 'pack_incomplete',
  FormulaError = 'formula_error',
  // Строка и справочники
  DuplicateInFile = 'duplicate_in_file',
  SkuNotFound = 'sku_not_found',
  SkuArchived = 'sku_archived',
  ManualSku = 'manual_sku',
  CategoryNotFound = 'category_not_found',
  CategoryArchived = 'category_archived',
  /** Кода магазина Korzinka нет среди действующих «Наших магазинов» («Цены и продажи», конкуренты). */
  OurStoreNotFound = 'our_store_not_found',
  OurStoreArchived = 'our_store_archived',
  // Предупреждения строки
  PurchasePriceMissing = 'purchase_price_missing',
  SalesVolumeZero = 'sales_volume_zero',
  PriceChangeOverThreshold = 'price_change_over_threshold',
  RegularPriceBelowPrice = 'regular_price_below_price',
  PromoEnded = 'promo_ended',
  CategoryCreated = 'category_created',
  PackNotRecognized = 'pack_not_recognized',
  // Предупреждения файла
  ColumnMissing = 'column_missing',
  SalesPeriodFromHeader = 'sales_period_from_header',
  SalesPeriodMissing = 'sales_period_missing',
  // Прошлая волна из Excel (BE-11.04)
  /** SKU нет в справочнике: строка прошлой волны пропускается. */
  SkuSkipped = 'sku_skipped',
  /** Блок конкурента в файле не сопоставлен ни с одной сетью: его цены пропускаются. */
  CompetitorNotFound = 'competitor_not_found',
  // Конкуренты и маркеты (Q-61)
  CompetitorArchived = 'competitor_archived',
  /** Вид в файле не совпал с карточкой конкурента или с другой строкой файла. */
  CompetitorKindMismatch = 'competitor_kind_mismatch',
  CityNotFound = 'city_not_found',
  /** Город с таким названием есть в нескольких регионах. */
  CityAmbiguous = 'city_ambiguous',
  OurStoreOtherRegion = 'our_store_other_region',
  /** Один маркет в файле дважды: конкурент, город и название совпали. */
  StoreDuplicateInFile = 'store_duplicate_in_file',
  /** Маркет есть, но в архиве: загрузка его не возвращает. */
  StoreArchived = 'store_archived',
}

const WARNINGS: ReadonlySet<ImportIssueCode> = new Set([
  ImportIssueCode.PurchasePriceMissing,
  ImportIssueCode.SalesVolumeZero,
  ImportIssueCode.PriceChangeOverThreshold,
  ImportIssueCode.RegularPriceBelowPrice,
  ImportIssueCode.PromoEnded,
  ImportIssueCode.CategoryCreated,
  ImportIssueCode.PackNotRecognized,
  ImportIssueCode.ColumnMissing,
  ImportIssueCode.SalesPeriodFromHeader,
  ImportIssueCode.SalesPeriodMissing,
  ImportIssueCode.SkuSkipped,
  ImportIssueCode.CompetitorNotFound,
  ImportIssueCode.StoreArchived,
]);

export function severityOf(code: ImportIssueCode): ImportIssueSeverity {
  return WARNINGS.has(code)
    ? ImportIssueSeverity.Warning
    : ImportIssueSeverity.Error;
}
