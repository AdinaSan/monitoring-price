import { NotificationChannel } from '../../../common/enums';
import { EMAIL_DEFAULTS } from './email-defaults';
import { TELEGRAM_DEFAULTS } from './telegram-defaults';
import type { TemplateDefault } from './template-text';

export type { LocalizedText, TemplateDefault } from './template-text';

/** Шаблоны канала по умолчанию в порядке показа. */
export function templateDefaults(
  channel: NotificationChannel,
): readonly TemplateDefault[] {
  return channel === NotificationChannel.Telegram
    ? TELEGRAM_DEFAULTS
    : EMAIL_DEFAULTS;
}
