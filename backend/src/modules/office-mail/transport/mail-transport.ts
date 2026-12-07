/** Письмо: простой текст, по одному получателю. */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Отправка писем — за абстракцией, чтобы в тестах подменять SMTP. */
export abstract class MailTransport {
  abstract send(message: MailMessage): Promise<void>;
}
