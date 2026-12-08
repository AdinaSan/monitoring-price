import type { AppRow, RowCategory } from "../../contracts/collection";
import { withCheckDigit } from "../../../lib/barcode/ean";
import { priceWarnings } from "./rules";

const MS_PER_DAY = 86_400_000;
const PREVIOUS_AGE_DAYS = 14;
const BASE_PRICE = 4500;
const PRICE_STEP = 500;
const PRICE_SPREAD = 60;
const PRICE_MULTIPLIER = 7919;
const SAP_BASE = 100000;
/** Штрихкоды SKU корзины: 12 цифр тела + контрольная (EAN-13 с префиксом Узбекистана 478). */
const EAN_BODY_BASE = 478000000000;
const SPEC_EVERY = 4;
const ATTENTION_EVERY = 9;
const OOS_INDEX = 11;
const OFFICE_CHECKED_INDEX = 5;
const OFFICE_CHECKED_PLAIN_INDEX = 7;
const PROMO_INDEX = 3;
const ATTENTION_MULTIPLIER = 10;
const PROMO_DISCOUNT = 0.85;
const ROUND_TO = 100;

const CATALOG: readonly { name: string; items: readonly string[] }[] = [
  { name: "Молочное", items: ["Молоко 2,5%", "Кефир 2,5%", "Творог 5%", "Сметана 20%", "Йогурт"] },
  { name: "Бакалея", items: ["Сахар-песок", "Гречка", "Рис девзира", "Мука", "Макароны"] },
  {
    name: "Яйца",
    items: ["Яйца С1", "Яйца С0", "Яйца перепелиные", "Яйца столовые", "Яйца 10 шт"],
  },
  { name: "Хлеб", items: ["Хлеб формовой", "Батон", "Лаваш", "Лепёшка", "Хлеб ржаной"] },
  { name: "Напитки", items: ["Вода 1,5 л", "Сок яблочный", "Чай чёрный", "Кофе", "Лимонад"] },
  { name: "Мясо и птица", items: ["Курица", "Говядина", "Фарш", "Колбаса", "Сосиски"] },
  { name: "Овощи и фрукты", items: ["Картофель", "Морковь", "Лук", "Яблоки", "Бананы"] },
  { name: "Бытовая химия", items: ["Порошок", "Мыло", "Шампунь", "Гель для душа", "Салфетки"] },
];
const SIZES = ["0,5 кг", "1 кг", "2 кг"] as const;
const SPEC_HINT = "Категория С1, лоток 30 шт; самые дешёвые на полке";
const REVIEWER = "Малика Турсунова";
const REVIEW_AGE_MINUTES = 90;
const THANKS_AFTER_MINUTES = 1;
const MS_PER_MINUTE = 60_000;

/** Что офис вернул на доработку: код причины и комментарий (макет CardRework). */
const REWORK_FEEDBACK: readonly { reason: OfficeReason; comment: string }[] = [
  { reason: "price", comment: "Цена на фото 12 900, в строке 129 000. Уточните, пожалуйста." },
  { reason: "photo", comment: "Ценник на фото не читается, переснимите ближе." },
];

type OfficeReason = NonNullable<AppRow["office_return_reason"]>;
type OfficeFields = Pick<
  AppRow,
  | "office_comment"
  | "office_return_reason"
  | "office_comment_author"
  | "office_comment_at"
  | "office_edited"
  | "office_thanks"
>;

/** Строка без обратной связи офиса: её нет ни в одном статусе, кроме «На доработке» и «Проверено офисом». */
export const NO_OFFICE_FIELDS: OfficeFields = {
  office_comment: null,
  office_return_reason: null,
  office_comment_author: null,
  office_comment_at: null,
  office_edited: false,
  office_thanks: null,
};

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * MS_PER_MINUTE).toISOString();
}

export const MOCK_CATEGORIES: readonly { id: string; name: string }[] = CATALOG.map(
  (category, index) => ({ id: `cat-${index + 1}`, name: category.name }),
);

export interface RowsFixtureOptions {
  /** Сколько строк с начала уже отмечено (ввод цены, «Актуально», «Нет в наличии», «Внимание»). */
  collected: number;
  /** Сколько последних строк вернул офис на доработку. */
  rework: number;
  /** Строка «Проверено офисом» (только если среди отмеченных). */
  withOfficeChecked: boolean;
}

function roundPrice(value: number): number {
  return Math.round(value / ROUND_TO) * ROUND_TO;
}

/** Строки задания: 8 категорий по ~15 SKU, у каждого есть прошлая цена. Детерминированно. */
export function buildRows(taskId: string, total: number, options: RowsFixtureOptions): AppRow[] {
  const previousAt = new Date(Date.now() - PREVIOUS_AGE_DAYS * MS_PER_DAY).toISOString();
  return Array.from({ length: total }, (_, index): AppRow => {
    const categoryIndex = index % CATALOG.length;
    const category = CATALOG[categoryIndex];
    const base = BASE_PRICE + ((index * PRICE_MULTIPLIER) % PRICE_SPREAD) * PRICE_STEP;
    const previous = { shelf_price: base, regular_price: base, collected_at: previousAt };
    const row: AppRow = {
      id: `${taskId}-row-${index + 1}`,
      version: 1,
      category_id: `cat-${categoryIndex + 1}`,
      sku: {
        id: `sku-${index + 1}`,
        code: String(SAP_BASE + index),
        name: `${category?.items[index % 5] ?? "Товар"} ${SIZES[index % SIZES.length] ?? ""}`.trim(),
        pack: index % 2 === 0 ? { qty: 1, unit: "kg" } : null,
        spec: index % SPEC_EVERY === 0 ? SPEC_HINT : null,
        ean: withCheckDigit(String(EAN_BODY_BASE + index)),
      },
      status: "not_marked",
      availability: null,
      shelf_price: null,
      regular_price: null,
      is_promo: false,
      comment: null,
      warnings: [],
      photo_requested: false,
      previous,
      ...NO_OFFICE_FIELDS,
      editable: true,
      analog: null,
      price_per_our_pack: null,
      bazaar: null,
      promo: null,
      photos: [],
    };
    return applyCollected(row, index, total, options);
  });
}

function applyCollected(row: AppRow, index: number, total: number, o: RowsFixtureOptions): AppRow {
  if (index >= total - o.rework) {
    const feedback = REWORK_FEEDBACK[(index - (total - o.rework)) % REWORK_FEEDBACK.length];
    return {
      ...row,
      status: "rework",
      availability: "in",
      shelf_price: row.previous ? row.previous.shelf_price : null,
      office_comment: feedback?.comment ?? null,
      office_return_reason: feedback?.reason ?? null,
      office_comment_author: REVIEWER,
      office_comment_at: minutesAgo(REVIEW_AGE_MINUTES),
    };
  }
  if (index >= o.collected) return row;
  const base = row.previous?.shelf_price ?? BASE_PRICE;
  if (index === OOS_INDEX) return { ...row, status: "entered", availability: "oos" };
  const attention = index % ATTENTION_EVERY === ATTENTION_EVERY - 1;
  const promo = index === PROMO_INDEX;
  const shelf = attention
    ? base * ATTENTION_MULTIPLIER
    : promo
      ? roundPrice(base * PROMO_DISCOUNT)
      : base;
  const warnings = priceWarnings(shelf, row.previous);
  const checked =
    o.withOfficeChecked && (index === OFFICE_CHECKED_INDEX || index === OFFICE_CHECKED_PLAIN_INDEX);
  const thanked = o.withOfficeChecked && index === OFFICE_CHECKED_INDEX;
  return {
    ...row,
    status: checked
      ? "office_checked"
      : warnings.length > 0
        ? "attention"
        : index % 2 === 0
          ? "actual"
          : "entered",
    availability: "in",
    shelf_price: shelf,
    regular_price: promo ? base : shelf,
    is_promo: promo,
    warnings,
    photo_requested: warnings.length > 0,
    editable: !checked,
    office_edited: thanked,
    office_thanks: thanked
      ? {
          author: REVIEWER,
          at: minutesAgo(REVIEW_AGE_MINUTES - THANKS_AFTER_MINUTES),
          comment: null,
        }
      : null,
  };
}

const DONE_STATUSES: readonly string[] = ["actual", "entered", "attention", "office_checked"];

/** Категории с подсчётом отмеченных строк (как считает клиент: `rework` ещё не отмечена). */
export function buildCategories(rows: readonly AppRow[]): RowCategory[] {
  return MOCK_CATEGORIES.map((category) => {
    const own = rows.filter((row) => row.category_id === category.id);
    return {
      id: category.id,
      name: category.name,
      total: own.length,
      done: own.filter((row) => DONE_STATUSES.includes(row.status)).length,
    };
  }).filter((category) => category.total > 0);
}
