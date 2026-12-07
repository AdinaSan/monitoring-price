import { PromoIndexRule, PromoInputField } from '../../../common/enums';

/** Тип промо по умолчанию (BE-1.02, BE-2.11). */
export interface PromoTypeSeed {
  code: string;
  nameRu: string;
  nameUz: string;
  nameEn: string;
  indexRule: PromoIndexRule;
  paidQty: number | null;
  freeQty: number | null;
  inputFields: PromoInputField[];
}

/** Стабильные коды типов промо по умолчанию — на них ссылаются расчёт PI и экспорт. */
export enum DefaultPromoTypeCode {
  OnePlusOne = 'one_plus_one',
  TwoPlusOne = 'two_plus_one',
  CardPrice = 'card_price',
  DiscountPercent = 'discount_percent',
  Other = 'other',
}

/**
 * Правила индекса — ТЗ §6 «Типы промо»: «1+1» и «2+1» — по цене за 1 шт (1+1 при 14 000 = 7 000);
 * цена по карте в основной PI не идёт и считается отдельным «PI по карте»; «Другое» не учитывается.
 * Скидка % учитывается в фактическом PI по цене на полке. Названия — как в словарях @pm/i18n (promo.*).
 * Порядок массива = sort_order.
 */
export const PROMO_TYPE_SEEDS: readonly PromoTypeSeed[] = [
  {
    code: DefaultPromoTypeCode.OnePlusOne,
    nameRu: '1+1',
    nameUz: '1+1',
    nameEn: '1+1',
    indexRule: PromoIndexRule.Count,
    paidQty: 1,
    freeQty: 1,
    inputFields: [PromoInputField.PromoUntil],
  },
  {
    code: DefaultPromoTypeCode.TwoPlusOne,
    nameRu: '2+1',
    nameUz: '2+1',
    nameEn: '2+1',
    indexRule: PromoIndexRule.Count,
    paidQty: 2,
    freeQty: 1,
    inputFields: [PromoInputField.PromoUntil],
  },
  {
    code: DefaultPromoTypeCode.CardPrice,
    nameRu: 'Цена по карте',
    nameUz: 'Karta boʻyicha narx',
    nameEn: 'Card price',
    // Q-44: по умолчанию в PI — цена без карты; `count` — по карте, `separate` — отдельный PI.
    indexRule: PromoIndexRule.Exclude,
    paidQty: null,
    freeQty: null,
    inputFields: [PromoInputField.CardPrice, PromoInputField.PromoUntil],
  },
  {
    code: DefaultPromoTypeCode.DiscountPercent,
    nameRu: 'Скидка %',
    nameUz: 'Chegirma %',
    nameEn: 'Discount %',
    indexRule: PromoIndexRule.Count,
    paidQty: null,
    freeQty: null,
    inputFields: [
      PromoInputField.RegularPrice,
      PromoInputField.DiscountPercent,
      PromoInputField.PromoUntil,
    ],
  },
  {
    code: DefaultPromoTypeCode.Other,
    nameRu: 'Другое',
    nameUz: 'Boshqa',
    nameEn: 'Other',
    indexRule: PromoIndexRule.Exclude,
    paidQty: null,
    freeQty: null,
    inputFields: [PromoInputField.MechanicNote, PromoInputField.PromoUntil],
  },
];
