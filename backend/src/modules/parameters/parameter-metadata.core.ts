import { SystemParameterKey } from '../../common/enums';
import { ParameterGroup, ParameterUnit } from './parameter-metadata.types';
import { MINUTES_PER_DAY, meta } from './parameter-metadata.helpers';

const { Tasks, Access } = ParameterGroup;
const { Percent, Seconds, Minutes, Hours, Days, Count, Ratio } = ParameterUnit;

/** Параметры заданий, блокировок и доступа (первые два раздела экрана). */
export const CORE_PARAMETER_METADATA = {
  [SystemParameterKey.PriceDeviationThresholdPercent]: meta(
    Tasks,
    {
      ru: 'Порог отклонения цены от прошлой',
      uz: 'Narxning oldingisidan çetlaniş çegarasi',
      en: 'Price deviation threshold',
    },
    {
      ru: 'Если цена отличается от прошлого сбора больше чем на этот процент, оператор видит «Внимание» (ТЗ §4, §5).',
      uz: 'Narx oldingi yiğişdan bu foizdan köproq farq qilsa, operator «Diqqat» belgisini köradi (TZ §4, §5).',
      en: 'If the price differs from the previous collection by more than this percentage, the operator sees “Attention” (spec §4, §5).',
    },
    { unit: Percent, min: 1, max: 1000 },
  ),
  [SystemParameterKey.PriceRatioReviewThreshold]: meta(
    Tasks,
    {
      ru: 'Порог отличия цен для проверки',
      uz: 'Tekşiruv uçun narxlar farqi çegarasi',
      en: 'Price ratio review threshold',
    },
    {
      ru: 'Строка, где цены отличаются больше чем в это число раз, ждёт проверки офиса (ТЗ §6).',
      uz: 'Narxlari bu qiymatdan köp marta farq qiladigan satr ofis tekşiruvini kutadi (TZ §6).',
      en: 'A row whose prices differ by more than this factor waits for office review (spec §6).',
    },
    { unit: Ratio, min: 1.1, max: 100 },
  ),
  [SystemParameterKey.LockTimeoutMinutes]: meta(
    Tasks,
    {
      ru: 'Таймаут блокировки маркета',
      uz: 'Dökon bandligi taymauti',
      en: 'Store lock timeout',
    },
    {
      ru: 'Через сколько минут без активности маркет автоматически освобождается (ТЗ §5, §7: 3 часа).',
      uz: 'Faollik bölmasa, dökon neça daqiqadan keyin avtomatik böşatiladi (TZ §5, §7: 3 soat).',
      en: 'After how many minutes of inactivity a store is released automatically (spec §5, §7: 3 hours).',
    },
    { unit: Minutes, min: 5, max: MINUTES_PER_DAY },
  ),
  [SystemParameterKey.LockReminderMinutes]: meta(
    Tasks,
    {
      ru: 'Напоминание до автоосвобождения',
      uz: 'Avtomatik böşatişdan oldingi eslatma',
      en: 'Lock expiry reminder',
    },
    {
      ru: 'За сколько минут до автоосвобождения бот напоминает оператору; меньше таймаута блокировки (ТЗ §4).',
      uz: 'Avtomatik böşatişdan neça daqiqa oldin bot operatorga eslatadi; bandlik taymautidan kam bölişi kerak (TZ §4).',
      en: 'How many minutes before automatic release the bot reminds the operator; must be less than the lock timeout (spec §4).',
    },
    { unit: Minutes, min: 1, max: MINUTES_PER_DAY },
  ),
  [SystemParameterKey.FreeStoreChoiceEnabled]: meta(
    Tasks,
    {
      ru: 'Свободный выбор маркетов',
      uz: 'Dökonlarni erkin tanlaş',
      en: 'Free store choice',
    },
    {
      ru: 'Включено — оператор берёт и неназначенные маркеты; выключено — только назначенные. Q-33: по умолчанию выключено.',
      uz: 'Yoqilgan — operator tayinlanmagan dökonlarni ham oladi; öçirilgan — faqat tayinlanganlarni. Q-33: standart böyiça öçirilgan.',
      en: 'On — the operator also takes unassigned stores; off — only assigned ones. Q-33: off by default.',
    },
  ),
  [SystemParameterKey.InvitationTtlHours]: meta(
    Access,
    {
      ru: 'Срок действия приглашения',
      uz: 'Taklifnoma amal qiliş muddati',
      en: 'Invitation lifetime',
    },
    {
      ru: 'Сколько часов действует ссылка-приглашение оператора (ТЗ §2: 72 ч).',
      uz: 'Operator taklif havolasi neça soat amal qiladi (TZ §2: 72 soat).',
      en: 'How many hours the operator invitation link stays valid (spec §2: 72 hours).',
    },
    { unit: Hours, min: 1, max: 720 },
  ),
  [SystemParameterKey.InvitationRevokeOnPhoneMismatch]: meta(
    Access,
    {
      ru: 'Гасить приглашение при чужом номере',
      uz: 'Notöğri raqamda taklifnomani bekor qiliş',
      en: 'Revoke invitation on phone mismatch',
    },
    {
      ru: 'Включено — после несовпадения номера ссылка гаснет и офис перевыпускает её (Q-29).',
      uz: 'Yoqilgan — raqam mos kelmaganidan keyin havola öçadi va ofis uni qayta beradi (Q-29).',
      en: 'On — after a phone number mismatch the link expires and the office reissues it (Q-29).',
    },
  ),
  [SystemParameterKey.AppInitDataMaxAgeSeconds]: meta(
    Access,
    {
      ru: 'Срок годности initData Mini App',
      uz: 'Mini App initData yaroqlilik muddati',
      en: 'Mini App initData max age',
    },
    {
      ru: 'Насколько старым может быть подписанный Telegram `initData` при входе в Mini App.',
      uz: 'Mini Appʼga kirişda Telegram imzolagan `initData` qançalik eski bölişi mümkin.',
      en: 'How old the signed Telegram `initData` may be when signing in to the Mini App.',
    },
    { unit: Seconds, min: 60, max: 604_800 },
  ),
  [SystemParameterKey.AppSessionTtlHours]: meta(
    Access,
    {
      ru: 'Время жизни сессии Mini App',
      uz: 'Mini App sessiyasi umri',
      en: 'Mini App session lifetime',
    },
    {
      ru: 'Через сколько часов бездействия сессия оператора истекает; Mini App входит заново.',
      uz: 'Operator sessiyasi neça soat faolsizlikdan keyin tugaydi; Mini App qayta kiradi.',
      en: 'After how many hours of inactivity the operator session expires; the Mini App signs in again.',
    },
    { unit: Hours, min: 1, max: 720 },
  ),
  [SystemParameterKey.LoginMaxFailedAttempts]: meta(
    Access,
    {
      ru: 'Неудачных попыток входа до блокировки',
      uz: 'Bloklaşdan oldingi muvaffaqiyatsiz urinişlar',
      en: 'Failed sign-in attempts before lockout',
    },
    {
      ru: 'После стольких неудачных попыток подряд вход в админку блокируется (ТЗ §8: 5).',
      uz: 'Ketma-ket şunça muvaffaqiyatsiz urinişdan keyin admin panelga kiriş bloklanadi (TZ §8: 5).',
      en: 'After this many failed attempts in a row, sign-in to the admin panel is blocked (spec §8: 5).',
    },
    { unit: Count, min: 1, max: 100 },
  ),
  [SystemParameterKey.LoginLockoutMinutes]: meta(
    Access,
    {
      ru: 'Длительность блокировки входа',
      uz: 'Kirişni bloklaş davomiyligi',
      en: 'Sign-in lockout duration',
    },
    {
      ru: 'На сколько минут блокируется вход после неудачных попыток (ТЗ §8: 15).',
      uz: 'Muvaffaqiyatsiz urinişlardan keyin kiriş neça daqiqaga bloklanadi (TZ §8: 15).',
      en: 'For how many minutes sign-in is blocked after failed attempts (spec §8: 15).',
    },
    { unit: Minutes, min: 1, max: MINUTES_PER_DAY },
  ),
  [SystemParameterKey.AdminSessionTtlHours]: meta(
    Access,
    {
      ru: 'Сессия админки',
      uz: 'Admin sessiyasi',
      en: 'Admin session lifetime',
    },
    {
      ru: 'Через сколько часов бездействия сессия админки истекает (Q-19: 12 ч).',
      uz: 'Admin sessiyasi neça soat faolsizlikdan keyin tugaydi (Q-19: 12 soat).',
      en: 'After how many hours of inactivity the admin session expires (Q-19: 12 hours).',
    },
    { unit: Hours, min: 1, max: 720 },
  ),
  [SystemParameterKey.AdminSessionRememberTtlDays]: meta(
    Access,
    {
      ru: 'Сессия админки с «Запомнить меня»',
      uz: '«Eslab qoliş» bilan admin sessiyasi',
      en: 'Admin session lifetime with “Remember me”',
    },
    {
      ru: 'Срок сессии админки, если сотрудник выбрал «Запомнить меня» (Q-19: 30 дней).',
      uz: 'Xodim «Eslab qoliş»ni tanlasa, admin sessiyasi muddati (Q-19: 30 kun).',
      en: 'Admin session lifetime when the employee chooses “Remember me” (Q-19: 30 days).',
    },
    { unit: Days, min: 1, max: 365 },
  ),
  [SystemParameterKey.PasswordMinLength]: meta(
    Access,
    {
      ru: 'Минимальная длина пароля',
      uz: 'Parolning minimal uzunligi',
      en: 'Minimum password length',
    },
    {
      ru: 'Минимальная длина пароля сотрудников офиса; максимум 128 (Q-32: 12).',
      uz: 'Ofis xodimlari parolining minimal uzunligi; maksimum 128 (Q-32: 12).',
      en: 'Minimum password length for office staff; maximum is 128 (Q-32: 12).',
    },
    { unit: Count, min: 8, max: 128 },
  ),
} as const satisfies Partial<
  Record<SystemParameterKey, ReturnType<typeof meta>>
>;
