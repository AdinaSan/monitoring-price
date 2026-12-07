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

const EMAIL_TEMPLATES: TemplateDefaults[] = [
  {
    event: "rows_pending_review",
    channel: "email",
    can_disable: true,
    variables: ["rows", "region"],
    subject: text(
      "Ждут проверки: {{rows}}",
      "Tekshiruv kutmoqda: {{rows}}",
      "Awaiting review: {{rows}}",
    ),
    body: text(
      "Доброе утро! В регионе «{{region}}» ждут проверки {{rows}}.",
      "Xayrli tong! «{{region}}» hududida {{rows}} tekshiruv kutmoqda.",
      "Good morning! In “{{region}}” {{rows}} are awaiting review.",
    ),
    button: null,
  },
  {
    event: "wave_collected",
    channel: "email",
    can_disable: true,
    variables: ["wave", "region"],
    subject: text("Волна {{wave}} собрана", "{{wave}}-davr yigʻildi", "Wave {{wave}} collected"),
    body: text(
      "Волна {{wave}} в регионе «{{region}}» собрана и ждёт проверки.",
      "«{{region}}» hududida {{wave}}-davr yigʻildi va tekshiruvni kutmoqda.",
      "Wave {{wave}} in “{{region}}” is collected and awaiting review.",
    ),
    button: null,
  },
  {
    event: "export_ready",
    channel: "email",
    can_disable: true,
    variables: ["file"],
    subject: text("Выгрузка готова", "Eksport tayyor", "Export is ready"),
    body: text(
      "Выгрузка «{{file}}» готова — скачайте её в разделе «Экспорт».",
      "«{{file}}» eksporti tayyor — uni «Eksport» boʻlimidan yuklab oling.",
      "Export “{{file}}” is ready — download it in the Export section.",
    ),
    button: null,
  },
  {
    event: "operator_login_denied",
    channel: "email",
    can_disable: true,
    variables: ["phone"],
    subject: text(
      "Оператору отказано во входе",
      "Operatorga kirish rad etildi",
      "Operator sign-in denied",
    ),
    body: text(
      "Номер {{phone}} не совпал с приглашением, вход оператору отказан.",
      "{{phone}} raqami taklifnomaga mos kelmadi, operatorga kirish rad etildi.",
      "The number {{phone}} did not match the invitation, so the operator was denied access.",
    ),
    button: null,
  },
];

export function seedTemplateDefaults(): TemplateDefaults[] {
  return [...TELEGRAM_TEMPLATES, ...EMAIL_TEMPLATES];
}
