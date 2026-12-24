import type { Category, PackUnit, ProductGroup, Sku, SkuSet, SkuSource } from "../types";
import { withCheckDigit } from "./catalog-validation";
import { MOCK_NOW_ISO, seedId } from "./common";

const KIND_CATEGORY = 11;
const KIND_SKU = 12;

type CategoryRow = readonly [sap: string, ru: string, uz: string, en: string, group: ProductGroup];

const CATEGORY_ROWS: readonly CategoryRow[] = [
  ["1010", "Молочные продукты", "Sut mahsulotlari", "Dairy", "fresh"],
  ["1020", "Бакалея", "Baqqollik", "Grocery", "dry"],
  ["1030", "Крупы и макароны", "Yorma va makaron", "Grains and pasta", "dry"],
  ["1040", "Масло и жиры", "Yoğ va moy", "Oils and fats", "dry"],
  ["1050", "Овощи и фрукты", "Sabzavot va mevalar", "Fruit and vegetables", "fresh"],
  ["1060", "Яйца", "Tuxum", "Eggs", "fresh"],
  ["1070", "Напитки", "Ichimliklar", "Beverages", "dry"],
  ["1080", "Бытовая химия", "Maishiy kimyo", "Household chemicals", "non_food"],
];

export function seedCategories(): Category[] {
  return CATEGORY_ROWS.map(([sap, ru, uz, en, group], index) => ({
    id: seedId(KIND_CATEGORY, index + 1),
    sap_code: sap,
    name_ru: ru,
    name_uz: uz,
    name_en: en,
    product_group: group,
    sku_count: 0,
    archived_at: null,
    created_at: MOCK_NOW_ISO,
    updated_at: MOCK_NOW_ISO,
  }));
}

type SkuRow = readonly [
  name: string,
  category: number,
  qty: number | null,
  unit: PackUnit | null,
  brand: string | null,
  ean: string | null,
  source: SkuSource,
  spec?: string,
];

const SKU_ROWS: readonly SkuRow[] = [
  ["Молоко 3,2% 1 л", 1, 1, "l", "Лазурное", "478000000001", "sap"],
  ["Кефир 2,5% 900 мл", 1, 900, "ml", "Лазурное", "478000000002", "sap"],
  ["Сметана 20% 400 г", 1, 400, "g", "Асаль", "478000000003", "sap"],
  ["Творог 5% 200 г", 1, 200, "g", "Асаль", null, "sap"],
  ["Масло сливочное 82% 180 г", 1, 180, "g", "Лазурное", "478000000004", "sap"],
  ["Сахар-песок 1 кг", 2, 1, "kg", "Корзинка", "478000000005", "sap"],
  ["Мука пшеничная в/с 2 кг", 2, 2, "kg", "Корзинка", "478000000006", "sap"],
  ["Соль поваренная 1 кг", 2, 1, "kg", null, "478000000007", "sap"],
  ["Рис девзира 1 кг", 3, 1, "kg", null, null, "manual", "Длиннозёрный, красноватый, без примесей"],
  ["Гречка ядрица 800 г", 3, 800, "g", "Увелка", "478000000008", "sap"],
  ["Макароны спагетти 400 г", 3, 400, "g", "Вкус Узбекистана", "478000000009", "xlsx"],
  ["Масло подсолнечное 1 л", 4, 1, "l", "Олейна", "478000000010", "sap"],
  ["Масло хлопковое 5 л", 4, 5, "l", "Золотая нива", "478000000011", "sap"],
  ["Помидоры свежие", 5, 1, "kg", null, null, "manual", "Красные, плотные, диаметр 6–8 см"],
  ["Картофель мытый", 5, 1, "kg", null, null, "manual", "Крупный, без зелени и ростков"],
  ["Яблоки Семеренко", 5, 1, "kg", null, null, "manual", "Зелёные, диаметр 7 см и больше"],
  ["Яйца куриные С1 10 шт", 6, 10, "pcs", null, null, "manual", "Белые, категория С1"],
  ["Вода питьевая негазированная 1,5 л", 7, 1500, "ml", "Ай-Сув", "478000000012", "sap"],
  ["Сок яблочный 1 л", 7, 1, "l", "Рич", "478000000013", "sap"],
  ["Чай чёрный 100 пак.", 7, 100, "pcs", "Акбар", "478000000014", "sap"],
  ["Порошок стиральный 3 кг", 8, 3, "kg", "Ариэль", "478000000015", "sap"],
  ["Средство для посуды 500 мл", 8, 500, "ml", "Фэри", "478000000016", "xlsx"],
];

const ROW_REPEATS = 3;
/** Каждый третий SKU мока не состоит ни в одной корзине; у остальных — одна или две. */
const BASKETS_COUNT_PERIOD = 3;

/** KVI — первые 30 SKU, TOP — 10 из них, SKVI и First Price — по несколько; остальные без набора. */
const SET_RANGES: readonly (readonly [set: SkuSet, from: number, to: number])[] = [
  ["kvi", 1, 30],
  ["skvi", 31, 36],
  ["top", 1, 4],
  ["top", 19, 24],
  ["first_price", 20, 22],
];

const seedSets = (n: number): SkuSet[] =>
  SET_RANGES.filter(([, from, to]) => n >= from && n <= to).map(([set]) => set);

/** Каталог мока: 22 исходных позиции × 3 «отделов» ≈ 66 SKU, чтобы список был постраничным. */
export function seedSkus(categories: readonly Category[]): Sku[] {
  const skus: Sku[] = [];
  for (let repeat = 0; repeat < ROW_REPEATS; repeat += 1) {
    SKU_ROWS.forEach(([name, category, qty, unit, brand, ean, source, spec], index) => {
      const n = repeat * SKU_ROWS.length + index + 1;
      const ref = categories[category - 1];
      skus.push({
        id: seedId(KIND_SKU, n),
        code: source === "manual" ? `M-${String(n).padStart(6, "0")}` : String(100_000 + n * 7),
        source,
        name: repeat === 0 ? name : `${name} (${repeat + 1})`,
        category: ref
          ? {
              id: ref.id,
              sap_code: ref.sap_code ?? "",
              name_ru: ref.name_ru,
              product_group: ref.product_group ?? "dry",
            }
          : null,
        brand,
        pack_qty: qty,
        pack_unit: unit,
        spec: spec ?? null,
        ean: ean && repeat === 0 ? withCheckDigit(ean) : null,
        km_number: source === "manual" ? 1000 + n : null,
        sets: seedSets(n),
        baskets_count: n % BASKETS_COUNT_PERIOD === 0 ? 0 : (n % 2) + 1,
        archived_at: null,
        created_at: MOCK_NOW_ISO,
        updated_at: MOCK_NOW_ISO,
      });
    });
  }
  return skus;
}

const CATALOG = seedSkus(seedCategories());

/** Id, код и название SKU справочника по его месту (с 1) — для миров мока, которые ссылаются на товар. */
export function catalogSkuAt(place: number): Pick<Sku, "id" | "code" | "name"> {
  const sku = CATALOG[place - 1];
  if (!sku) throw new Error(`В справочнике мока нет SKU №${String(place)}`);
  return { id: sku.id, code: sku.code, name: sku.name };
}
