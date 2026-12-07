import { SystemParameterKey } from '../../common/enums';
import { ParameterGroup, ParameterUnit } from './parameter-metadata.types';
import { MAX_PHOTO_RETENTION_MONTHS, meta } from './parameter-metadata.helpers';

import { ParameterFormat } from './parameter-metadata.types';

const { Index, Waves, Notifications, Storage, Contacts } = ParameterGroup;
const { Percent, Days, Months, Pixels, Count } = ParameterUnit;

/** Параметры PI, сроков волн, уведомлений, хранения и контактов. */
export const REST_PARAMETER_METADATA = {
  [SystemParameterKey.PiCoverageThresholdPercent]: meta(
    Index,
    {
      ru: 'Порог покрытия PI',
      uz: 'PI qamrov çegarasi',
      en: 'PI coverage threshold',
    },
    'Ниже этого покрытия PI показывается серым и не используется в выводах (ТЗ §6: 70%).',
    { unit: Percent, min: 1, max: 100 },
  ),
  [SystemParameterKey.MarketMedianMinCompetitors]: meta(
    Index,
    {
      ru: 'Минимум конкурентов для медианы рынка',
      uz: 'Bozor medianasi uçun minimal raqobatçilar',
      en: 'Minimum competitors for market median',
    },
    'Медиана рынка считается, если товар найден хотя бы у стольких конкурентов (ТЗ §6: 3).',
    { unit: Count, min: 1, max: 20 },
  ),
  [SystemParameterKey.FirstPriceDiffFromCompetitor]: meta(
    Index,
    {
      ru: 'Средняя разница от цены конкурента',
      uz: 'Örtaça farq raqobatçi narxidan',
      en: 'Average difference from competitor price',
    },
    'База «Средней разницы» в сводке выгрузки (Q-45): выключено — цена конкурента / наша − 1 (по умолчанию); включено — наша / цена конкурента − 1. Действует, пока формулы средней разницы в «Метриках и формулах» не изменены.',
  ),
  [SystemParameterKey.SalesWeightPeriodDays]: meta(
    Index,
    {
      ru: 'Период продаж для веса SKU',
      uz: 'SKU vazni uçun savdo davri',
      en: 'Sales period for SKU weight',
    },
    'Объём продаж за сколько последних дней перед волной берётся как вес SKU (ТЗ §6: 10).',
    { unit: Days, min: 1, max: 90 },
  ),
  [SystemParameterKey.CollectionDaysWeek]: meta(
    Waves,
    {
      ru: 'Срок сбора, неделя',
      uz: 'Yiğiş muddati, haftalik',
      en: 'Collection days, weekly',
    },
    'Сколько дней на сбор в волне еженедельной корзины (Q-08: 3).',
    { unit: Days, min: 1, max: 14 },
  ),
  [SystemParameterKey.CollectionDaysTwoWeeks]: meta(
    Waves,
    {
      ru: 'Срок сбора, две недели',
      uz: 'Yiğiş muddati, ikki haftalik',
      en: 'Collection days, bi-weekly',
    },
    'Сколько дней на сбор в волне корзины раз в 2 недели (Q-08: 5).',
    { unit: Days, min: 1, max: 28 },
  ),
  [SystemParameterKey.CollectionDaysMonth]: meta(
    Waves,
    {
      ru: 'Срок сбора, месяц',
      uz: 'Yiğiş muddati, oylik',
      en: 'Collection days, monthly',
    },
    'Сколько дней на сбор в волне ежемесячной корзины (Q-08: 7).',
    { unit: Days, min: 1, max: 31 },
  ),
  [SystemParameterKey.ThanksDigestTime]: meta(
    Notifications,
    {
      ru: 'Время сводки благодарностей',
      uz: 'Minnatdorçilik xulosasi vaqti',
      en: 'Thanks digest time',
    },
    'Во сколько (ЧЧ:ММ, часовой пояс сервера) бот шлёт сводку «Спасибо» операторам (ТЗ §4: 19:00).',
  ),
  [SystemParameterKey.ReviewDigestEmailTime]: meta(
    Notifications,
    {
      ru: 'Время письма «строки ждут проверки»',
      uz: '«Satrlar tekşiruvni kutmoqda» xati vaqti',
      en: 'Review digest e-mail time',
    },
    'Во сколько (ЧЧ:ММ, часовой пояс сервера) офису уходит сводка строк на проверку (BE-4.11: 10:00).',
  ),
  [SystemParameterKey.ExportTemporaryLinkTtlDays]: meta(
    Storage,
    {
      ru: 'Срок временных ссылок на фото',
      uz: 'Rasmlarga vaqtinçalik havolalar muddati',
      en: 'Temporary photo link lifetime',
    },
    'Сколько дней действует временная ссылка на фото в выгрузке (ТЗ §5: 30).',
    { unit: Days, min: 1, max: 365 },
  ),
  [SystemParameterKey.PhotoRetentionMonths]: meta(
    Storage,
    {
      ru: 'Срок хранения фото',
      uz: 'Rasmlarni saqlaş muddati',
      en: 'Photo retention',
    },
    'Сколько месяцев хранятся фото (ТЗ §12; Q-01: 12 — предложение, ждёт решения).',
    { unit: Months, min: 1, max: MAX_PHOTO_RETENTION_MONTHS },
  ),
  [SystemParameterKey.PhotoMaxDimensionPx]: meta(
    Storage,
    {
      ru: 'Максимальный размер фото',
      uz: 'Rasmning maksimal ölçami',
      en: 'Maximum photo dimension',
    },
    'Фото сжимается на телефоне до этого размера по большей стороне (ТЗ §12: ~1600).',
    { unit: Pixels, min: 640, max: 4096 },
  ),
  [SystemParameterKey.SuperadminContactName]: meta(
    Contacts,
    {
      ru: 'Контакт суперадмина: имя',
      uz: 'Superadmin kontakti: ism',
      en: 'Superadmin contact: name',
    },
    'Имя на экране «Нет доступа»; пусто — берётся из учётной записи самого давнего суперадмина.',
  ),
  [SystemParameterKey.SuperadminContactEmail]: meta(
    Contacts,
    {
      ru: 'Контакт суперадмина: почта',
      uz: 'Superadmin kontakti: poçta',
      en: 'Superadmin contact: e-mail',
    },
    'Почта на экране «Нет доступа»; пусто — из учётной записи суперадмина.',
    { format: ParameterFormat.Email },
  ),
  [SystemParameterKey.SuperadminContactPhone]: meta(
    Contacts,
    {
      ru: 'Контакт суперадмина: телефон',
      uz: 'Superadmin kontakti: telefon',
      en: 'Superadmin contact: phone',
    },
    'Телефон в формате E.164 (+998901234567) на экране «Нет доступа»; пусто — из учётной записи суперадмина.',
    { format: ParameterFormat.Phone },
  ),
} as const satisfies Partial<
  Record<SystemParameterKey, ReturnType<typeof meta>>
>;
