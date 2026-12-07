import { FormulaField, FormulaFunction } from '../formula';
import type { LocalizedName } from './standard-metrics';

/** Подсказки редактора формул: что значит поле строки (RU/UZ/EN). */
export const FIELD_DESCRIPTIONS: Readonly<Record<FormulaField, LocalizedName>> =
  {
    [FormulaField.OurPrice]: {
      ru: 'Наша цена для сравнения (магазин региона, зональный магазин или РЦ корзины), сум',
      uz: 'Taqqoslash uchun bizning narx (hudud doʻkoni, zonal doʻkon yoki savat RN), soʻm',
      en: 'Our price for comparison (regional store, zonal store or basket price), UZS',
    },
    [FormulaField.CompetitorPrice]: {
      ru: 'Цена конкурента для сравнения: на нашу фасовку и по правилу типа промо, сум',
      uz: 'Taqqoslash uchun raqobatchi narxi: bizning qadoqqa va aksiya turi qoidasiga koʻra, soʻm',
      en: 'Competitor price for comparison: per our pack and by the promo type rule, UZS',
    },
    [FormulaField.ShelfPrice]: {
      ru: 'Цена на полке, как внёс оператор, сум',
      uz: 'Operator kiritgan javondagi narx, soʻm',
      en: 'Shelf price as entered by the operator, UZS',
    },
    [FormulaField.PricePerOurPack]: {
      ru: 'Цена на полке в пересчёте на нашу фасовку, без правил промо, сум',
      uz: 'Bizning qadoqqa qayta hisoblangan javon narxi, aksiya qoidalarisiz, soʻm',
      en: 'Shelf price converted to our pack, without promo rules, UZS',
    },
    [FormulaField.RegularPrice]: {
      ru: 'Обычная цена конкурента без акции, если указана, сум',
      uz: 'Raqobatchining aksiyasiz oddiy narxi (koʻrsatilgan boʻlsa), soʻm',
      en: 'Competitor regular price without promotion, if entered, UZS',
    },
    [FormulaField.SalesQty]: {
      ru: 'Объём продаж SKU по сети за 10 дней до волны, шт',
      uz: 'Davrdan oldingi 10 kunda tarmoq boʻyicha SKU savdosi, dona',
      en: 'SKU sales across the chain over 10 days before the wave, pcs',
    },
    [FormulaField.MarketMedian]: {
      ru: 'Медиана рынка по SKU (метрика market_median), сум',
      uz: 'SKU boʻyicha bozor medianasi (market_median metrikasi), soʻm',
      en: 'Market median for the SKU (market_median metric), UZS',
    },
    [FormulaField.PurchasePrice]: {
      ru: 'Закупочная цена SKU, сум',
      uz: 'SKU xarid narxi, soʻm',
      en: 'SKU purchase price, UZS',
    },
    [FormulaField.Found]: {
      ru: 'Товар найден у конкурента и цена идёт в сравнение',
      uz: 'Tovar raqobatchida topildi va narx taqqoslashga kiradi',
      en: 'The item was found at the competitor and its price is compared',
    },
    [FormulaField.IsAnalog]: {
      ru: 'Цена взята с аналога',
      uz: 'Narx analogdan olingan',
      en: 'The price is taken from an analogue',
    },
    [FormulaField.IsPromo]: {
      ru: 'У конкурента акция на этот товар',
      uz: 'Raqobatchida bu tovarga aksiya bor',
      en: 'The competitor has a promotion on this item',
    },
    [FormulaField.IsBazaar]: {
      ru: 'Конкурент — базар',
      uz: 'Raqobatchi — bozor',
      en: 'The competitor is a bazaar',
    },
  };

/** Подсказки редактора формул: синтаксис и смысл функций (RU/UZ/EN). */
export const FUNCTION_DESCRIPTIONS: Readonly<
  Record<FormulaFunction, LocalizedName>
> = {
  [FormulaFunction.Sum]: {
    ru: 'SUM(значение[, условие]) — сумма по строкам, где условие истинно',
    uz: 'SUM(qiymat[, shart]) — shart bajarilgan qatorlar yigʻindisi',
    en: 'SUM(value[, condition]) — sum over rows where the condition is true',
  },
  [FormulaFunction.Average]: {
    ru: 'AVERAGE(значение[, условие]) — среднее по строкам',
    uz: 'AVERAGE(qiymat[, shart]) — qatorlar boʻyicha oʻrtacha',
    en: 'AVERAGE(value[, condition]) — average over rows',
  },
  [FormulaFunction.Median]: {
    ru: 'MEDIAN(значение[, условие]) — медиана; при чётном числе — среднее двух средних',
    uz: 'MEDIAN(qiymat[, shart]) — mediana; juft sonda — ikki oʻrtadagining oʻrtachasi',
    en: 'MEDIAN(value[, condition]) — median; for an even count, the mean of the two middle values',
  },
  [FormulaFunction.Min]: {
    ru: 'MIN(значение[, условие]) — наименьшее значение',
    uz: 'MIN(qiymat[, shart]) — eng kichik qiymat',
    en: 'MIN(value[, condition]) — the smallest value',
  },
  [FormulaFunction.Max]: {
    ru: 'MAX(значение[, условие]) — наибольшее значение',
    uz: 'MAX(qiymat[, shart]) — eng katta qiymat',
    en: 'MAX(value[, condition]) — the largest value',
  },
  [FormulaFunction.Count]: {
    ru: 'COUNT([условие]) — число строк, где условие истинно',
    uz: 'COUNT([shart]) — shart bajarilgan qatorlar soni',
    en: 'COUNT([condition]) — number of rows where the condition is true',
  },
  [FormulaFunction.If]: {
    ru: 'IF(условие, если да, если нет)',
    uz: 'IF(shart, ha boʻlsa, yoʻq boʻlsa)',
    en: 'IF(condition, if true, if false)',
  },
  [FormulaFunction.Round]: {
    ru: 'ROUND(число, знаки) — округление, половина — от нуля',
    uz: 'ROUND(son, xonalar) — yaxlitlash, yarmi — noldan uzoqqa',
    en: 'ROUND(number, digits) — rounding, halves away from zero',
  },
  [FormulaFunction.Abs]: {
    ru: 'ABS(число) — модуль',
    uz: 'ABS(son) — modul',
    en: 'ABS(number) — absolute value',
  },
  [FormulaFunction.And]: {
    ru: 'AND(условие, …) — все условия истинны',
    uz: 'AND(shart, …) — barcha shartlar bajarilgan',
    en: 'AND(condition, …) — all conditions are true',
  },
  [FormulaFunction.Or]: {
    ru: 'OR(условие, …) — хотя бы одно условие истинно',
    uz: 'OR(shart, …) — kamida bitta shart bajarilgan',
    en: 'OR(condition, …) — at least one condition is true',
  },
  [FormulaFunction.Not]: {
    ru: 'NOT(условие) — отрицание',
    uz: 'NOT(shart) — inkor',
    en: 'NOT(condition) — negation',
  },
  [FormulaFunction.Na]: {
    ru: 'NA() — нет значения: результат пуст',
    uz: 'NA() — qiymat yoʻq: natija boʻsh',
    en: 'NA() — no value: the result is empty',
  },
};
