import { createTransport, type Transporter } from 'nodemailer';
import { type MailMessage, MailTransport } from './mail-transport';

export interface SmtpSettings {
  host: string;
  port: number;
  secure: boolean;
  user: string | undefined;
  password: string | undefined;
  from: string;
}

/** SMTP через nodemailer: Mailpit в разработке, Gmail с паролем приложения в production (Q-05). */
export class SmtpMailTransport extends MailTransport {
  private readonly transporter: Transporter;

  constructor(private readonly settings: SmtpSettings) {
    super();
    this.transporter = createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      auth:
        settings.user !== undefined && settings.password !== undefined
          ? { user: settings.user, pass: settings.password }
          : undefined,
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.settings.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  }
}
