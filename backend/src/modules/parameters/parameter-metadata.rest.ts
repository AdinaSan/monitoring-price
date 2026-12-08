import { SystemParameterKey } from '../../common/enums';
import { ParameterGroup, ParameterUnit } from './parameter-metadata.types';
import { MAX_PHOTO_RETENTION_MONTHS, meta } from './parameter-metadata.helpers';

import { ParameterFormat } from './parameter-metadata.types';

const { Index, Waves, Notifications, Storage, Contacts } = ParameterGroup;
const { Days, Months, Pixels, Count } = ParameterUnit;

/** Параметры PI, сроков волн, уведомлений, хранения и контактов. */
export const REST_PARAMETER_METADATA = {
  [SystemParameterKey.MarketMedianMinCompetitors]: meta(
    Index,
    {
      ru: 'Минимум конкурентов для медианы рынка',
      uz: 'Bozor medianasi uçun minimal raqobatçilar',
      en: 'Minimum competitors for market median',
    },
    {
      ru: 'Медиана рынка считается, если товар найден хотя бы у стольких конкурентов (ТЗ §6: 3).',
      uz: 'Tovar kamida şunça raqobatçida topilsa, bozor medianasi hisoblanadi (TZ §6: 3).',
      en: 'The market median is calculated if the product is found at no fewer than this many competitors (spec §6: 3).',
    },
    { unit: Count, min: 1, max: 20 },
  ),
  [SystemParameterKey.FirstPriceDiffFromCompetitor]: meta(
    Index,
    {
      ru: 'Средняя разница от цены конкурента',
      uz: 'Örtaça farq raqobatçi narxidan',
      en: 'Average difference from competitor price',
    },
    {
      ru: 'База «Средней разницы» в сводке выгрузки (Q-45): выключено — цена конкурента / наша − 1 (по умолчанию); включено — наша / цена конкурента − 1. Действует, пока формулы средней разницы в «Метриках и формулах» не изменены.',
      uz: 'Yuklama xulosasidagi «Örtaça farq» bazasi (Q-45): öçirilgan — raqobatçi narxi / bizniki − 1 (standart); yoqilgan — bizniki / raqobatçi narxi − 1. «Metrikalar va formulalar»dagi örtaça farq formulalari özgartirilmagunça amal qiladi.',
      en: 'Basis of the “Average difference” in the export summary (Q-45): off — competitor price / ours − 1 (default); on — ours / competitor price − 1. Applies until the average-difference formulas in “Metrics and formulas” are changed.',
    },
  ),
  [SystemParameterKey.SalesWeightPeriodDays]: meta(
    Index,
    {
      ru: 'Период продаж для веса SKU',
      uz: 'SKU vazni uçun savdo davri',
      en: 'Sales period for SKU weight',
    },
    {
      ru: 'Объём продаж за сколько последних дней перед волной берётся как вес SKU (ТЗ §6: 10).',
      uz: 'Tölqin oldidan oxirgi neça kunlik savdo hajmi SKU vazni sifatida olinadi (TZ §6: 10).',
      en: 'Sales volume for how many last days before a wave is taken as the SKU weight (spec §6: 10).',
    },
    { unit: Days, min: 1, max: 90 },
  ),
  [SystemParameterKey.CollectionDaysWeek]: meta(
    Waves,
    {
      ru: 'Срок сбора, неделя',
      uz: 'Yiğiş muddati, haftalik',
      en: 'Collection days, weekly',
    },
    {
      ru: 'Сколько дней на сбор в волне еженедельной корзины (Q-08: 3).',
      uz: 'Haftalik savat tölqinida yiğiş uçun neça kun beriladi (Q-08: 3).',
      en: 'How many days a weekly basket wave has for collection (Q-08: 3).',
    },
    { unit: Days, min: 1, max: 14 },
  ),
  [SystemParameterKey.CollectionDaysTwoWeeks]: meta(
    Waves,
    {
      ru: 'Срок сбора, две недели',
      uz: 'Yiğiş muddati, ikki haftalik',
      en: 'Collection days, bi-weekly',
    },
    {
      ru: 'Сколько дней на сбор в волне корзины раз в 2 недели (Q-08: 5).',
      uz: 'Ikki haftada bir savat tölqinida yiğiş uçun neça kun beriladi (Q-08: 5).',
      en: 'How many days a bi-weekly basket wave has for collection (Q-08: 5).',
    },
    { unit: Days, min: 1, max: 28 },
  ),
  [SystemParameterKey.CollectionDaysMonth]: meta(
    Waves,
    {
      ru: 'Срок сбора, месяц',
      uz: 'Yiğiş muddati, oylik',
      en: 'Collection days, monthly',
    },
    {
      ru: 'Сколько дней на сбор в волне ежемесячной корзины (Q-08: 7).',
      uz: 'Oylik savat tölqinida yiğiş uçun neça kun beriladi (Q-08: 7).',
      en: 'How many days a monthly basket wave has for collection (Q-08: 7).',
    },
    { unit: Days, min: 1, max: 31 },
  ),
  [SystemParameterKey.ThanksDigestTime]: meta(
    Notifications,
    {
      ru: 'Время сводки благодарностей',
      uz: 'Minnatdorçilik xulosasi vaqti',
      en: 'Thanks digest time',
    },
    {
      ru: 'Во сколько (ЧЧ:ММ, часовой пояс сервера) бот шлёт сводку «Спасибо» операторам (ТЗ §4: 19:00).',
      uz: 'Bot operatorlarga «Rahmat» xulosasini qaçon yuboradi (SS:DD, server vaqt zonasi) (TZ §4: 19:00).',
      en: 'At what time (HH:MM, server time zone) the bot sends the “Thanks” digest to operators (spec §4: 19:00).',
    },
  ),
  [SystemParameterKey.ReviewDigestEmailTime]: meta(
    Notifications,
    {
      ru: 'Время письма «строки ждут проверки»',
      uz: '«Satrlar tekşiruvni kutmoqda» xati vaqti',
      en: 'Review digest e-mail time',
    },
    {
      ru: 'Во сколько (ЧЧ:ММ, часовой пояс сервера) офису уходит сводка строк на проверку (BE-4.11: 10:00).',
      uz: 'Ofisga tekşiruvdagi satrlar xulosasi qaçon yuboriladi (SS:DD, server vaqt zonasi) (BE-4.11: 10:00).',
      en: 'At what time (HH:MM, server time zone) the office receives the digest of rows awaiting review (BE-4.11: 10:00).',
    },
  ),
  [SystemParameterKey.ExportTemporaryLinkTtlDays]: meta(
    Storage,
    {
      ru: 'Срок временных ссылок на фото',
      uz: 'Rasmlarga vaqtinçalik havolalar muddati',
      en: 'Temporary photo link lifetime',
    },
    {
      ru: 'Сколько дней действует временная ссылка на фото в выгрузке (ТЗ §5: 30).',
      uz: 'Yuklamadagi rasmga vaqtinçalik havola neça kun amal qiladi (TZ §5: 30).',
      en: 'How many days a temporary photo link in an export stays valid (spec §5: 30).',
    },
    { unit: Days, min: 1, max: 365 },
  ),
  [SystemParameterKey.PhotoRetentionMonths]: meta(
    Storage,
    {
      ru: 'Срок хранения фото',
      uz: 'Rasmlarni saqlaş muddati',
      en: 'Photo retention',
    },
    {
      ru: 'Сколько месяцев хранятся фото (ТЗ §12; Q-01: 12 — предложение, ждёт решения).',
      uz: 'Rasmlar neça oy saqlanadi (TZ §12; Q-01: 12 — taklif, qaror kutilmoqda).',
      en: 'How many months photos are kept (spec §12; Q-01: 12 — a proposal awaiting a decision).',
    },
    { unit: Months, min: 1, max: MAX_PHOTO_RETENTION_MONTHS },
  ),
  [SystemParameterKey.PhotoMaxDimensionPx]: meta(
    Storage,
    {
      ru: 'Максимальный размер фото',
      uz: 'Rasmning maksimal ölçami',
      en: 'Maximum photo dimension',
    },
    {
      ru: 'Фото сжимается на телефоне до этого размера по большей стороне (ТЗ §12: ~1600).',
      uz: 'Rasm telefonda katta tomoni böyiça şu ölçamgaça siqiladi (TZ §12: ~1600).',
      en: 'A photo is compressed on the phone to this size along its longer side (spec §12: ~1600).',
    },
    { unit: Pixels, min: 640, max: 4096 },
  ),
  [SystemParameterKey.SuperadminContactName]: meta(
    Contacts,
    {
      ru: 'Контакт суперадмина: имя',
      uz: 'Superadmin kontakti: ism',
      en: 'Superadmin contact: name',
    },
    {
      ru: 'Имя на экране «Нет доступа»; пусто — берётся из учётной записи самого давнего суперадмина.',
      uz: '«Ruxsat yöq» ekranidagi ism; böş — eng eski superadmin hisobidan olinadi.',
      en: 'Name on the “No access” screen; empty — taken from the oldest superadmin account.',
    },
  ),
  [SystemParameterKey.SuperadminContactEmail]: meta(
    Contacts,
    {
      ru: 'Контакт суперадмина: почта',
      uz: 'Superadmin kontakti: poçta',
      en: 'Superadmin contact: e-mail',
    },
    {
      ru: 'Почта на экране «Нет доступа»; пусто — из учётной записи суперадмина.',
      uz: '«Ruxsat yöq» ekranidagi poçta; böş — superadmin hisobidan.',
      en: 'E-mail on the “No access” screen; empty — taken from the superadmin account.',
    },
    { format: ParameterFormat.Email },
  ),
  [SystemParameterKey.SuperadminContactPhone]: meta(
    Contacts,
    {
      ru: 'Контакт суперадмина: телефон',
      uz: 'Superadmin kontakti: telefon',
      en: 'Superadmin contact: phone',
    },
    {
      ru: 'Телефон в формате E.164 (+998901234567) на экране «Нет доступа»; пусто — из учётной записи суперадмина.',
      uz: '«Ruxsat yöq» ekranidagi telefon E.164 formatida (+998901234567); böş — superadmin hisobidan.',
      en: 'Phone in E.164 format (+998901234567) on the “No access” screen; empty — taken from the superadmin account.',
    },
    { format: ParameterFormat.Phone },
  ),
} as const satisfies Partial<
  Record<SystemParameterKey, ReturnType<typeof meta>>
>;
