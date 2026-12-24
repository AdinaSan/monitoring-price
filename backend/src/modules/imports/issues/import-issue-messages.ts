import { Locale } from '../../../common/constants/locale.constants';
import { ImportIssueCode as C } from './import-issue-code.enum';

type Catalog = Readonly<Record<C, string>>;

/*
 * Тексты замечаний загрузки xlsx. Подстановки: `{header}` — заголовок колонки из файла,
 * остальные `{…}` — поля `params` замечания. Источник для i18n админки и для Swagger.
 */

const RU: Catalog = {
  [C.ValueRequired]: 'Заполните «{header}»',
  [C.InvalidNumber]: '«{header}»: не число ({value})',
  [C.InvalidInteger]: '«{header}»: нужно целое число ({value})',
  [C.InvalidDate]: '«{header}»: не дата ({value}); формат ДД.ММ.ГГГГ',
  [C.MustBePositive]: '«{header}»: должно быть больше 0',
  [C.MustBeNonNegative]: '«{header}»: не может быть меньше 0',
  [C.ValueTooLarge]: '«{header}»: не больше {max}',
  [C.ValueTooLong]: '«{header}»: не длиннее {max} символов',
  [C.InvalidValue]:
    '«{header}»: недопустимое значение {value}; можно: {allowed}',
  [C.InvalidCode]:
    '«{header}»: код SAP — латиница, цифры, . _ / - (не M-…), до {max} символов',
  [C.InvalidEan]:
    '«{header}»: штрихкод EAN-8 или EAN-13 с верной контрольной цифрой',
  [C.PackIncomplete]: 'Фасовка: укажите и количество, и единицу',
  [C.FormulaError]: '«{header}»: ошибка формулы {value}',
  [C.DuplicateInFile]: 'Код {code} повторяется (также в строке {first_row})',
  [C.SkuNotFound]:
    'SAP {code} нет в справочнике SKU — сначала загрузите справочник',
  [C.SkuArchived]: 'SKU {code} в архиве — восстановите его в справочнике',
  [C.ManualSku]: 'SKU {code} добавлен вручную — загрузкой не меняется',
  [C.CategoryNotFound]: 'Категории {code} нет в справочнике',
  [C.CategoryArchived]: 'Категория {code} в архиве',
  [C.OurStoreNotFound]:
    'Нашего магазина {code} нет среди действующих — проверьте код в «Наших магазинах»',
  [C.OurStoreArchived]: 'Магазин {code} в архиве — восстановите его',
  [C.PurchasePriceMissing]: 'Нет закупочной цены — сохранится пустой',
  [C.SalesVolumeZero]: 'Объём продаж 0 — SKU не повлияет на PI',
  [C.PriceChangeOverThreshold]:
    '«{header}»: {previous} → {current} ({change_percent}%), больше порога {threshold_percent}%',
  [C.RegularPriceBelowPrice]: 'Цена без РМ ({regular_price}) ниже РЦ ({price})',
  [C.PromoEnded]:
    'Акция закончилась {date} — раньше начала версии {valid_from}',
  [C.CategoryCreated]:
    'Категории «{name}» нет в справочнике — она будет создана при применении',
  [C.PackNotRecognized]:
    'Фасовка не распознана в названии — укажите её колонками фасовки или в карточке SKU: без неё цена аналога не пересчитается',
  [C.ColumnMissing]: 'Нет колонки «{header}» — значения будут пустыми',
  [C.SalesPeriodFromHeader]:
    'Период продаж {from} — {to} взят из заголовка «{header}». Проверьте, что он актуален',
  [C.SalesPeriodMissing]:
    'Период объёма продаж не указан ни в форме, ни в заголовке колонки',
  [C.SkuSkipped]: 'SAP {code} нет в справочнике SKU — строка не загрузится',
  [C.CompetitorNotFound]:
    'Конкурент «{name}» (колонка {letter}) не найден среди сетей — его цены не загрузятся',
  [C.CompetitorArchived]:
    'Конкурент «{name}» в архиве — сначала верните его из архива',
  [C.CompetitorKindMismatch]:
    '«{header}»: у конкурента «{name}» другой вид — {expected}',
  [C.CityNotFound]:
    'Города «{name}» нет в справочнике — добавьте его в «Регионы и города»',
  [C.CityAmbiguous]:
    'Город «{name}» есть в нескольких регионах ({regions}) — добавьте этот маркет вручную',
  [C.OurStoreOtherRegion]: 'Наш магазин {code} в другом регионе ({region})',
  [C.StoreDuplicateInFile]:
    'Маркет «{name}» повторяется (также в строке {first_row})',
  [C.StoreArchived]:
    'Маркет «{name}» уже есть, но в архиве — загрузка его не вернёт',
};

const UZ: Catalog = {
  [C.ValueRequired]: '«{header}»ni töldiring',
  [C.InvalidNumber]: '«{header}»: son emas ({value})',
  [C.InvalidInteger]: '«{header}»: butun son kerak ({value})',
  [C.InvalidDate]: '«{header}»: sana emas ({value}); format KK.OO.YYYY',
  [C.MustBePositive]: '«{header}»: 0 dan katta bölişi kerak',
  [C.MustBeNonNegative]: '«{header}»: 0 dan kiçik bölişi mumkin emas',
  [C.ValueTooLarge]: '«{header}»: {max} dan oşmasin',
  [C.ValueTooLong]: '«{header}»: {max} belgidan oşmasin',
  [C.InvalidValue]: '«{header}»: notöğri qiymat {value}; mumkin: {allowed}',
  [C.InvalidCode]:
    '«{header}»: SAP kodi — lotin harflari, raqamlar, . _ / - (M-… emas), {max} belgigaça',
  [C.InvalidEan]:
    '«{header}»: nazorat raqami töğri EAN-8 yoki EAN-13 ştrix-kodi',
  [C.PackIncomplete]: 'Qadoq: miqdor va birlikni birga körsating',
  [C.FormulaError]: '«{header}»: formula xatosi {value}',
  [C.DuplicateInFile]: '{code} kodi takrorlangan ({first_row}-qatorda ham)',
  [C.SkuNotFound]:
    'SAP {code} SKU maʼlumotnomasida yöq — avval maʼlumotnomani yuklang',
  [C.SkuArchived]: 'SKU {code} arxivda — maʼlumotnomada tiklang',
  [C.ManualSku]: 'SKU {code} qölda qöşilgan — yuklaş orqali özgarmaydi',
  [C.CategoryNotFound]: '{code} kategoriyasi maʼlumotnomada yöq',
  [C.CategoryArchived]: '{code} kategoriyasi arxivda',
  [C.OurStoreNotFound]:
    '{code} dökonimiz faol dökonlar orasida yöq — kodni «Bizning dökonlar»da tekşiring',
  [C.OurStoreArchived]: '{code} dökoni arxivda — uni tiklang',
  [C.PurchasePriceMissing]: 'Xarid narxi yöq — böş saqlanadi',
  [C.SalesVolumeZero]: 'Sotuv hajmi 0 — SKU PI ga taʼsir qilmaydi',
  [C.PriceChangeOverThreshold]:
    '«{header}»: {previous} → {current} ({change_percent}%), {threshold_percent}% çegarasidan oşdi',
  [C.RegularPriceBelowPrice]:
    'Aksiyasiz narx ({regular_price}) çakana narxdan ({price}) past',
  [C.PromoEnded]:
    'Aksiya {date} da tugagan — versiya boşlanişidan ({valid_from}) oldin',
  [C.CategoryCreated]:
    '«{name}» kategoriyasi maʼlumotnomada yöq — yuklaş qöllanganda yaratiladi',
  [C.PackNotRecognized]:
    'Qadoq nomdan aniqlanmadi — uni qadoq ustunlarida yoki SKU kartoçkasida körsating: usiz analog narxi qayta hisoblanmaydi',
  [C.ColumnMissing]: '«{header}» ustuni yöq — qiymatlar böş böladi',
  [C.SalesPeriodFromHeader]:
    'Sotuv davri {from} — {to} «{header}» sarlavhasidan olindi. Dolzarbligini tekşiring',
  [C.SalesPeriodMissing]:
    'Sotuv hajmi davri na şaklda, na ustun sarlavhasida körsatilmagan',
  [C.SkuSkipped]: 'SAP {code} SKU maʼlumotnomasida yöq — qator yuklanmaydi',
  [C.CompetitorNotFound]:
    '«{name}» raqobatçisi ({letter} ustuni) tarmoqlar orasida topilmadi — uning narxlari yuklanmaydi',
  [C.CompetitorArchived]:
    '«{name}» raqobatçisi arxivda — avval uni arxivdan qaytaring',
  [C.CompetitorKindMismatch]:
    '«{header}»: «{name}» raqobatçisining turi boşqa — {expected}',
  [C.CityNotFound]:
    '«{name}» şahri maʼlumotnomada yöq — uni «Viloyatlar va şaharlar» bölimida qöşing',
  [C.CityAmbiguous]:
    '«{name}» şahri bir neça viloyatda bor ({regions}) — bu dökonni qölda qöşing',
  [C.OurStoreOtherRegion]: '{code} dökonimiz boşqa viloyatda ({region})',
  [C.StoreDuplicateInFile]:
    '«{name}» dökoni takrorlangan ({first_row}-qatorda ham)',
  [C.StoreArchived]:
    '«{name}» dökoni bor, lekin arxivda — yuklaş uni qaytarmaydi',
};

const EN: Catalog = {
  [C.ValueRequired]: 'Fill in “{header}”',
  [C.InvalidNumber]: '“{header}”: not a number ({value})',
  [C.InvalidInteger]: '“{header}”: a whole number is required ({value})',
  [C.InvalidDate]: '“{header}”: not a date ({value}); use DD.MM.YYYY',
  [C.MustBePositive]: '“{header}”: must be greater than 0',
  [C.MustBeNonNegative]: '“{header}”: cannot be negative',
  [C.ValueTooLarge]: '“{header}”: at most {max}',
  [C.ValueTooLong]: '“{header}”: at most {max} characters',
  [C.InvalidValue]: '“{header}”: invalid value {value}; allowed: {allowed}',
  [C.InvalidCode]:
    '“{header}”: SAP code — Latin letters, digits, . _ / - (not M-…), up to {max} characters',
  [C.InvalidEan]:
    '“{header}”: EAN-8 or EAN-13 barcode with a valid check digit',
  [C.PackIncomplete]: 'Pack size: give both the quantity and the unit',
  [C.FormulaError]: '“{header}”: formula error {value}',
  [C.DuplicateInFile]: 'Code {code} is repeated (also in row {first_row})',
  [C.SkuNotFound]:
    'SAP {code} is not in the SKU catalogue — upload the catalogue first',
  [C.SkuArchived]: 'SKU {code} is archived — restore it in the catalogue',
  [C.ManualSku]: 'SKU {code} was added manually — uploads do not change it',
  [C.CategoryNotFound]: 'Category {code} is not in the catalogue',
  [C.CategoryArchived]: 'Category {code} is archived',
  [C.OurStoreNotFound]:
    'Our store {code} is not among the active stores — check the code in “Our stores”',
  [C.OurStoreArchived]: 'Store {code} is archived — restore it',
  [C.PurchasePriceMissing]: 'No purchase price — it will be stored empty',
  [C.SalesVolumeZero]: 'Sales volume is 0 — the SKU will not affect PI',
  [C.PriceChangeOverThreshold]:
    '“{header}”: {previous} → {current} ({change_percent}%), above the {threshold_percent}% threshold',
  [C.RegularPriceBelowPrice]:
    'Price without promo ({regular_price}) is below the retail price ({price})',
  [C.PromoEnded]:
    'Promo ended on {date} — before the version start {valid_from}',
  [C.CategoryCreated]:
    'Category “{name}” is not in the catalogue — it will be created on apply',
  [C.PackNotRecognized]:
    'Pack size not recognised in the name — set it in the pack columns or the SKU card: the analog price cannot be recalculated without it',
  [C.ColumnMissing]: 'Column “{header}” is missing — values will be empty',
  [C.SalesPeriodFromHeader]:
    'Sales period {from} — {to} is taken from the header “{header}”. Check that it is current',
  [C.SalesPeriodMissing]:
    'The sales volume period is given neither in the form nor in the column header',
  [C.SkuSkipped]:
    'SAP {code} is not in the SKU catalogue — the row will not be loaded',
  [C.CompetitorNotFound]:
    'Competitor “{name}” (column {letter}) is not among the chains — its prices will not be loaded',
  [C.CompetitorArchived]: 'Competitor “{name}” is archived — restore it first',
  [C.CompetitorKindMismatch]:
    '“{header}”: competitor “{name}” has another type — {expected}',
  [C.CityNotFound]:
    'City “{name}” is not in the directory — add it in “Regions and cities”',
  [C.CityAmbiguous]:
    'City “{name}” exists in several regions ({regions}) — add this store manually',
  [C.OurStoreOtherRegion]: 'Our store {code} is in another region ({region})',
  [C.StoreDuplicateInFile]:
    'Store “{name}” is repeated (also in row {first_row})',
  [C.StoreArchived]:
    'Store “{name}” exists but is archived — the upload will not restore it',
};

export const IMPORT_ISSUE_MESSAGES: Readonly<Record<Locale, Catalog>> = {
  [Locale.Ru]: RU,
  [Locale.Uz]: UZ,
  [Locale.En]: EN,
};

/** Таблица кодов для описания в Swagger: `code` — RU / UZ / EN. */
export function describeIssueCodes(): string {
  return Object.values(C)
    .map((code) => `- \`${code}\` — ${RU[code]} / ${UZ[code]} / ${EN[code]}`)
    .join('\n');
}
