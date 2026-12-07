import {
  type MailMessage,
  MailTransport,
} from '../../src/modules/office-mail/transport/mail-transport';

/** SMTP для e2e: письма складываются в память; `failNext` — сколько ближайших отправок упадёт. */
export class CapturingMailTransport extends MailTransport {
  readonly sent: MailMessage[] = [];
  failNext = 0;

  send(message: MailMessage): Promise<void> {
    if (this.failNext > 0) {
      this.failNext -= 1;
      return Promise.reject(new Error('SMTP unavailable (test)'));
    }
    this.sent.push(message);
    return Promise.resolve();
  }

  to(email: string): MailMessage[] {
    return this.sent.filter((message) => message.to === email);
  }
}
