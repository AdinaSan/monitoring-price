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
      uz: 'Narxning oldingisidan chetlanish chegarasi',
      en: 'Price deviation threshold',
    },
    'Если цена отличается от прошлой волны больше чем на этот процент, оператор видит «Внимание» (ТЗ §4, §5).',
    { unit: Percent, min: 1, max: 1000 },
  ),
  [SystemParameterKey.PriceRatioReviewThreshold]: meta(
    Tasks,
    {
      ru: 'Порог отличия цен для проверки',
      uz: 'Tekshiruv uchun narxlar farqi chegarasi',
      en: 'Price ratio review threshold',
    },
    'Строка, где цены отличаются больше чем в это число раз, ждёт проверки офиса (ТЗ §6).',
    { unit: Ratio, min: 1.1, max: 100 },
  ),
  [SystemParameterKey.LockTimeoutMinutes]: meta(
    Tasks,
    {
      ru: 'Таймаут блокировки маркета',
      uz: 'Doʻkon bandligi taymauti',
      en: 'Store lock timeout',
    },
    'Через сколько минут без активности маркет автоматически освобождается (ТЗ §5, §7: 3 часа).',
    { unit: Minutes, min: 5, max: MINUTES_PER_DAY },
  ),
  [SystemParameterKey.LockReminderMinutes]: meta(
    Tasks,
    {
      ru: 'Напоминание до автоосвобождения',
      uz: 'Avtomatik boʻshatishdan oldingi eslatma',
      en: 'Lock expiry reminder',
    },
    'За сколько минут до автоосвобождения бот напоминает оператору; меньше таймаута блокировки (ТЗ §4).',
    { unit: Minutes, min: 1, max: MINUTES_PER_DAY },
  ),
  [SystemParameterKey.FreeStoreChoiceEnabled]: meta(
    Tasks,
    {
      ru: 'Свободный выбор маркетов',
      uz: 'Doʻkonlarni erkin tanlash',
      en: 'Free store choice',
    },
    'Включено — оператор берёт и неназначенные маркеты; выключено — только назначенные. Q-33: по умолчанию выключено.',
  ),
  [SystemParameterKey.InvitationTtlHours]: meta(
    Access,
    {
      ru: 'Срок действия приглашения',
      uz: 'Taklifnoma amal qilish muddati',
      en: 'Invitation lifetime',
    },
    'Сколько часов действует ссылка-приглашение оператора (ТЗ §2: 72 ч).',
    { unit: Hours, min: 1, max: 720 },
  ),
  [SystemParameterKey.InvitationRevokeOnPhoneMismatch]: meta(
    Access,
    {
      ru: 'Гасить приглашение при чужом номере',
      uz: 'Notoʻgʻri raqamda taklifnomani bekor qilish',
      en: 'Revoke invitation on phone mismatch',
    },
    'Включено — после несовпадения номера ссылка гаснет и офис перевыпускает её (Q-29).',
  ),
  [SystemParameterKey.AppInitDataMaxAgeSeconds]: meta(
    Access,
    {
      ru: 'Срок годности initData Mini App',
      uz: 'Mini App initData yaroqlilik muddati',
      en: 'Mini App initData max age',
    },
    'Насколько старым может быть подписанный Telegram `initData` при входе в Mini App.',
    { unit: Seconds, min: 60, max: 604_800 },
  ),
  [SystemParameterKey.AppSessionTtlHours]: meta(
    Access,
    {
      ru: 'Время жизни сессии Mini App',
      uz: 'Mini App sessiyasi umri',
      en: 'Mini App session lifetime',
    },
    'Через сколько часов бездействия сессия оператора истекает; Mini App входит заново.',
    { unit: Hours, min: 1, max: 720 },
  ),
  [SystemParameterKey.LoginMaxFailedAttempts]: meta(
    Access,
    {
      ru: 'Неудачных попыток входа до блокировки',
      uz: 'Bloklashdan oldingi muvaffaqiyatsiz urinishlar',
      en: 'Failed sign-in attempts before lockout',
    },
    'После стольких неудачных попыток подряд вход в админку блокируется (ТЗ §8: 5).',
    { unit: Count, min: 1, max: 100 },
  ),
  [SystemParameterKey.LoginLockoutMinutes]: meta(
    Access,
    {
      ru: 'Длительность блокировки входа',
      uz: 'Kirishni bloklash davomiyligi',
      en: 'Sign-in lockout duration',
    },
    'На сколько минут блокируется вход после неудачных попыток (ТЗ §8: 15).',
    { unit: Minutes, min: 1, max: MINUTES_PER_DAY },
  ),
  [SystemParameterKey.AdminSessionTtlHours]: meta(
    Access,
    {
      ru: 'Сессия админки',
      uz: 'Admin sessiyasi',
      en: 'Admin session lifetime',
    },
    'Через сколько часов бездействия сессия админки истекает (Q-19: 12 ч).',
    { unit: Hours, min: 1, max: 720 },
  ),
  [SystemParameterKey.AdminSessionRememberTtlDays]: meta(
    Access,
    {
      ru: 'Сессия админки с «Запомнить меня»',
      uz: '«Eslab qolish» bilan admin sessiyasi',
      en: 'Admin session lifetime with “Remember me”',
    },
    'Срок сессии админки, если сотрудник выбрал «Запомнить меня» (Q-19: 30 дней).',
    { unit: Days, min: 1, max: 365 },
  ),
  [SystemParameterKey.PasswordMinLength]: meta(
    Access,
    {
      ru: 'Минимальная длина пароля',
      uz: 'Parolning minimal uzunligi',
      en: 'Minimum password length',
    },
    'Минимальная длина пароля сотрудников офиса; максимум 128 (Q-32: 12).',
    { unit: Count, min: 8, max: 128 },
  ),
} as const satisfies Partial<
  Record<SystemParameterKey, ReturnType<typeof meta>>
>;
