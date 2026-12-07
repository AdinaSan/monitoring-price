import type { LocalizedText, NotificationTemplate } from "../types";

/** Шаблон по умолчанию: всё, кроме признаков «изменён» и «включён» — они живут в состоянии мока. */
export type TemplateDefaults = Omit<
  NotificationTemplate,
  "is_enabled" | "is_customized" | "updated_at"
>;

function text(ru: string, uz: string, en: string): LocalizedText {
  return { ru, uz, en };
}

const TELEGRAM_TEMPLATES: TemplateDefaults[] = [
  {
    event: "invite",
    channel: "telegram",
    can_disable: false,
    variables: ["link", "valid_for"],
    subject: null,
    body: text(
      "Korzinka: вас пригласили в мониторинг цен. Откройте ссылку в Telegram: {{link}} Ссылка действует {{valid_for}}.",
      "Korzinka: sizni narxlar monitoringiga taklif qilishdi. Havolani Telegramda oching: {{link}} Havola {{valid_for}} amal qiladi.",
      "Korzinka: you have been invited to price monitoring. Open the link in Telegram: {{link}} The link is valid for {{valid_for}}.",
    ),
    button: null,
  },
  {
    event: "new_task",
    channel: "telegram",
    can_disable: true,
    variables: ["wave", "stores", "deadline"],
    subject: null,
    body: text(
      "Новое задание на волну {{wave}}:\n{{stores}}\nСобрать до {{deadline}}.",
      "{{wave}}-davr uchun yangi topshiriq:\n{{stores}}\n{{deadline}} gacha yigʻing.",
      "New task for wave {{wave}}:\n{{stores}}\nCollect by {{deadline}}.",
    ),
    button: text("Открыть задания", "Topshiriqlarni ochish", "Open tasks"),
  },
  {
    event: "lock_expiry_reminder",
    channel: "telegram",
    can_disable: true,
    variables: ["store", "time_left", "idle"],
    subject: null,
    body: text(
      "Через {{time_left}} «{{store}}» освободится — не было активности {{idle}}. Продолжите, чтобы оставить маркет за собой.",
      "{{time_left}}dan keyin «{{store}}» boʻshaydi — {{idle}} faollik boʻlmadi. Doʻkonni oʻzingizda qoldirish uchun davom eting.",
      "In {{time_left}} “{{store}}” will be released — no activity for {{idle}}. Continue to keep the store.",
    ),
    button: text("Продолжить сбор", "Yigʻishni davom ettirish", "Continue collecting"),
  },
  {
    event: "collection_summary",
    channel: "telegram",
    can_disable: true,
    variables: ["done", "total", "photos", "warnings"],
    subject: null,
    body: text(
      "Готово: {{done}} из {{total}}, фото {{photos}}, предупреждений {{warnings}}. Маркет освобождён.",
      "Tayyor: {{total}} tadan {{done}} tasi, {{photos}} ta rasm, {{warnings}} ta ogohlantirish. Doʻkon boʻshatildi.",
      "Done: {{done}} of {{total}}, {{photos}} photos, {{warnings}} warnings. Store released.",
    ),
    button: null,
  },
  {
    event: "collection_auto_finished",
    channel: "telegram",
    can_disable: true,
    variables: ["store", "done", "total"],
    subject: null,
    body: text(
      "Сбор в «{{store}}» завершён по сроку волны: {{done}} из {{total}}.",
      "«{{store}}»dagi yigʻish davr muddati boʻyicha yakunlandi: {{total}} tadan {{done}} tasi.",
      "Collection in “{{store}}” finished at the wave deadline: {{done}} of {{total}}.",
    ),
    button: null,
  },
  {
    event: "thanks_digest",
    channel: "telegram",
    can_disable: true,
    variables: ["accepted", "thanks"],
    subject: null,
    body: text(
      "Сегодня офис принял {{accepted}} ваших и сказал спасибо {{thanks}}. Хорошего вечера!",
      "Bugun ofis {{accepted}} qatoringizni qabul qildi va {{thanks}} rahmat aytdi. Xayrli kech!",
      "Today the office accepted {{accepted}} of yours and said thanks {{thanks}}. Have a good evening!",
    ),
    button: null,
  },
  {
    event: "row_returned",
    channel: "telegram",
    can_disable: true,
    variables: ["store", "rows", "details"],
    subject: null,
    body: text(
      "Вернули на доработку {{rows}} в «{{store}}».\n{{details}}",
      "«{{store}}»da {{rows}} qayta ishlashga qaytarildi.\n{{details}}",
      "{{rows}} in “{{store}}” returned for rework.\n{{details}}",
    ),
    button: text("Открыть", "Ochish", "Open"),
  },
];

/** Письма офису — как тексты по умолчанию бэкенда (`email-defaults.ts`). */
const EMAIL_TEMPLATES: TemplateDefaults[] = [
  {
    event: "rows_pending_review",
    channel: "email",
    can_disable: true,
    variables: ["date", "markets", "rows", "regions", "link"],
    subject: text(
      "Ждут проверки: маркетов {{markets}}, строк {{rows}}",
      "Tekshiruv kutmoqda: doʻkonlar {{markets}}, qatorlar {{rows}}",
      "Awaiting review: {{markets}} stores, {{rows}} rows",
    ),
    body: text(
      "Доброе утро!\n\nНа {{date}} ждут проверки:\nмаркетов — {{markets}}, строк — {{rows}}.\nРегионы: {{regions}}.\n\nОткрыть проверку: {{link}}",
      "Xayrli tong!\n\n{{date}} holatiga tekshiruv kutmoqda:\ndoʻkonlar — {{markets}}, qatorlar — {{rows}}.\nHududlar: {{regions}}.\n\nTekshiruvni ochish: {{link}}",
      "Good morning!\n\nAs of {{date}}, awaiting review:\nstores — {{markets}}, rows — {{rows}}.\nRegions: {{regions}}.\n\nOpen review: {{link}}",
    ),
    button: null,
  },
  {
    event: "wave_collected",
    channel: "email",
    can_disable: true,
    variables: ["wave", "basket", "region", "collected", "not_collected", "link"],
    subject: text(
      "Волна {{wave}} · {{basket}} собрана — {{region}}",
      "{{wave}}-davr · {{basket}} yigʻildi — {{region}}",
      "Wave {{wave}} · {{basket}} collected — {{region}}",
    ),
    body: text(
      "Волна {{wave}} корзины {{basket}} в регионе «{{region}}» собрана.\nСобрано маркетов: {{collected}}, не собрано: {{not_collected}}.\n\nОткрыть проверку: {{link}}",
      "«{{region}}» hududida {{basket}} savatining {{wave}}-davri yigʻildi.\nYigʻilgan doʻkonlar: {{collected}}, yigʻilmagan: {{not_collected}}.\n\nTekshiruvni ochish: {{link}}",
      "Wave {{wave}} of basket {{basket}} in “{{region}}” is collected.\nStores collected: {{collected}}, not collected: {{not_collected}}.\n\nOpen review: {{link}}",
    ),
    button: null,
  },
  {
    event: "export_ready",
    channel: "email",
    can_disable: true,
    variables: ["name", "link"],
    subject: text(
      "Выгрузка готова: {{name}}",
      "Eksport tayyor: {{name}}",
      "Export ready: {{name}}",
    ),
    body: text(
      "Выгрузка «{{name}}» готова.\n\nСкачать: {{link}}",
      "«{{name}}» eksporti tayyor.\n\nYuklab olish: {{link}}",
      "The export “{{name}}” is ready.\n\nDownload: {{link}}",
    ),
    button: null,
  },
  {
    event: "operator_login_denied",
    channel: "email",
    can_disable: true,
    variables: ["operator", "phone", "invited_phone", "link"],
    subject: text(
      "Отказ во входе: {{operator}}",
      "Kirish rad etildi: {{operator}}",
      "Login denied: {{operator}}",
    ),
    body: text(
      "Оператор {{operator}} открыл приглашение, но поделился номером {{phone}}, а приглашение выписано на {{invited_phone}}. Вход не выполнен.\n\nЕсли номер сменился — выпустите новое приглашение: {{link}}",
      "Operator {{operator}} taklifni ochdi, lekin {{phone}} raqamini yubordi, taklif esa {{invited_phone}} raqamiga berilgan. Kirish amalga oshmadi.\n\nRaqam oʻzgargan boʻlsa — yangi taklif yarating: {{link}}",
      "Operator {{operator}} opened the invitation but shared {{phone}}, while the invitation is for {{invited_phone}}. Login denied.\n\nIf the number has changed, issue a new invitation: {{link}}",
    ),
    button: null,
  },
];

export function seedTemplateDefaults(): TemplateDefaults[] {
  return [...TELEGRAM_TEMPLATES, ...EMAIL_TEMPLATES];
}
