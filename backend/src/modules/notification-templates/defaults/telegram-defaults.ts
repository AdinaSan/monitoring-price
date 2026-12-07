import { NotificationEvent } from '../../../common/enums';
import type { TemplateDefault } from './template-text';

/**
 * Уведомления оператору в Telegram по умолчанию — тексты из макета «Настройки → Телеграм-бот».
 * Числа с существительным бот подставляет уже в нужной форме («2 строки», «5 строк», «почти 3 часа»),
 * поэтому в шаблоне — `{{rows}}`, а не «{{count}} строк».
 */
export const TELEGRAM_DEFAULTS: readonly TemplateDefault[] = [
  {
    event: NotificationEvent.Invite,
    variables: ['link', 'valid_for'],
    subject: null,
    body: {
      ru: 'Korzinka: вас пригласили в мониторинг цен. Откройте ссылку в Telegram: {{link}} Ссылка действует {{valid_for}}.',
      uz: 'Korzinka: sizni narxlar monitoringiga taklif qilishdi. Havolani Telegramda oching: {{link}} Havola {{valid_for}} amal qiladi.',
      en: 'Korzinka: you have been invited to price monitoring. Open the link in Telegram: {{link}} The link is valid for {{valid_for}}.',
    },
    button: null,
    canDisable: false,
  },
  {
    event: NotificationEvent.NewTask,
    // `deadline` — срок сбора волны, бот форматирует его на языке оператора («12 дек, 00:00»).
    variables: ['wave', 'stores', 'deadline'],
    subject: null,
    body: {
      ru: 'Новое задание на волну {{wave}}:\n{{stores}}\nСобрать до {{deadline}}',
      uz: '{{wave}}-davr uchun yangi topshiriq:\n{{stores}}\n{{deadline}} gacha yigʻish kerak',
      en: 'New task for wave {{wave}}:\n{{stores}}\nCollect by {{deadline}}',
    },
    button: {
      ru: 'Открыть задания',
      uz: 'Topshiriqlarni ochish',
      en: 'Open tasks',
    },
    canDisable: true,
  },
  {
    event: NotificationEvent.LockExpiryReminder,
    variables: ['store', 'time_left', 'idle'],
    subject: null,
    body: {
      ru: 'Через {{time_left}} «{{store}}» освободится — не было активности {{idle}}. Продолжите, чтобы оставить маркет за собой.',
      uz: '{{time_left}}dan keyin «{{store}}» boʻshaydi — {{idle}} faollik boʻlmadi. Doʻkonni oʻzingizda qoldirish uchun davom eting.',
      en: 'In {{time_left}} “{{store}}” will be released — no activity for {{idle}}. Continue to keep the store.',
    },
    button: {
      ru: 'Продолжить сбор',
      uz: 'Yigʻishni davom ettirish',
      en: 'Continue collecting',
    },
    canDisable: true,
  },
  {
    event: NotificationEvent.CollectionSummary,
    variables: ['store', 'done', 'total', 'photos', 'warnings'],
    subject: null,
    body: {
      ru: 'Готово: {{done}} из {{total}}, фото {{photos}}, предупреждений {{warnings}}. Маркет освобождён.',
      uz: 'Tayyor: {{total}} tadan {{done}} tasi, {{photos}} ta rasm, {{warnings}} ta ogohlantirish. Doʻkon boʻshatildi.',
      en: 'Done: {{done}} of {{total}}, {{photos}} photos, {{warnings}} warnings. Store released.',
    },
    button: null,
    canDisable: true,
  },
  {
    event: NotificationEvent.CollectionAutoFinished,
    variables: ['store', 'done', 'total'],
    subject: null,
    body: {
      ru: 'Срок волны закончился: сбор в «{{store}}» завершён автоматически, внесено {{done}} из {{total}}. Внесённое ушло на проверку.',
      uz: 'Davr muddati tugadi: «{{store}}»da yigʻish avtomatik yakunlandi, {{total}} tadan {{done}} tasi kiritildi. Kiritilganlar tekshiruvga yuborildi.',
      en: 'The wave deadline has passed: collection in “{{store}}” finished automatically, {{done}} of {{total}} entered. The entries went to review.',
    },
    button: null,
    canDisable: true,
  },
  {
    event: NotificationEvent.ThanksDigest,
    variables: ['accepted', 'thanks'],
    subject: null,
    body: {
      ru: 'Сегодня офис принял {{accepted}} и сказал спасибо {{thanks}}. Хорошего вечера!',
      uz: 'Bugun ofis {{accepted}}ingizni qabul qildi va {{thanks}} rahmat aytdi. Xayrli kech!',
      en: 'Today the office accepted {{accepted}} of yours and said thanks {{thanks}}. Have a good evening!',
    },
    button: null,
    canDisable: true,
  },
  {
    event: NotificationEvent.RowReturned,
    variables: ['store', 'rows', 'details'],
    subject: null,
    body: {
      ru: 'Вернули на доработку {{rows}} в «{{store}}».\n{{details}}',
      uz: '«{{store}}»da {{rows}} qayta ishlashga qaytarildi.\n{{details}}',
      en: '{{rows}} in “{{store}}” returned for rework.\n{{details}}',
    },
    button: { ru: 'Открыть', uz: 'Ochish', en: 'Open' },
    canDisable: true,
  },
];
