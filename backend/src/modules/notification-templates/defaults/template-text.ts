import type { NotificationEvent } from '../../../common/enums';

/** Текст на трёх языках интерфейса (RU, UZ латиницей, EN). */
export interface LocalizedText {
  ru: string;
  uz: string;
  en: string;
}

/** Шаблон уведомления по умолчанию: где подставляются переменные и есть ли кнопка. */
export interface TemplateDefault {
  event: NotificationEvent;
  /** Переменные `{{name}}`, которые можно использовать в тексте и кнопке. */
  variables: readonly string[];
  /** Тема письма; null — не письмо (Telegram). */
  subject: LocalizedText | null;
  body: LocalizedText;
  /** Подпись кнопки под сообщением; null — у сообщения нет кнопки. */
  button: LocalizedText | null;
  /** Можно ли офису выключить это уведомление. */
  canDisable: boolean;
}
