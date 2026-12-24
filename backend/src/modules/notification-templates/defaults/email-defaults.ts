import { NotificationEvent } from '../../../common/enums';
import type { TemplateDefault } from './template-text';

/**
 * Письма офису по умолчанию (BE-4.11; Q-05). Числа — отдельными значениями («маркетов: 3»),
 * без согласования слов, поэтому подставляются как есть. `{{link}}` — ссылка в админку.
 */
export const EMAIL_DEFAULTS: readonly TemplateDefault[] = [
  {
    event: NotificationEvent.RowsPendingReview,
    variables: ['date', 'markets', 'rows', 'regions', 'link'],
    subject: {
      ru: 'Ждут проверки: маркетов {{markets}}, строк {{rows}}',
      uz: 'Tekşiruv kutmoqda: dökonlar {{markets}}, qatorlar {{rows}}',
      en: 'Awaiting review: {{markets}} stores, {{rows}} rows',
    },
    body: {
      ru: 'Доброе утро!\n\nНа {{date}} ждут проверки:\nмаркетов — {{markets}}, строк — {{rows}}.\nРегионы: {{regions}}.\n\nОткрыть проверку: {{link}}',
      uz: 'Xayrli tong!\n\n{{date}} holatiga tekşiruv kutmoqda:\ndökonlar — {{markets}}, qatorlar — {{rows}}.\nHududlar: {{regions}}.\n\nTekşiruvni oçiş: {{link}}',
      en: 'Good morning!\n\nAs of {{date}}, awaiting review:\nstores — {{markets}}, rows — {{rows}}.\nRegions: {{regions}}.\n\nOpen review: {{link}}',
    },
    button: null,
    canDisable: true,
  },
  {
    event: NotificationEvent.WaveCollected,
    variables: [
      'wave',
      'period',
      'basket',
      'region',
      'collected',
      'not_collected',
      'link',
    ],
    subject: {
      ru: '{{basket}} · {{period}}: все маркеты собраны — {{region}}',
      uz: '{{basket}} · {{period}}: barça dökonlar yiğildi — {{region}}',
      en: '{{basket}} · {{period}}: all stores collected — {{region}}',
    },
    body: {
      ru: 'Сбор {{basket}} · {{period}} в регионе «{{region}}» завершён.\nСобрано маркетов: {{collected}}, не собрано: {{not_collected}}.\n\nОткрыть проверку: {{link}}',
      uz: '«{{region}}» hududida {{basket}} · {{period}} yiğişi yakunlandi.\nYiğilgan dökonlar: {{collected}}, yiğilmagan: {{not_collected}}.\n\nTekşiruvni oçiş: {{link}}',
      en: 'Collection {{basket}} · {{period}} in “{{region}}” is complete.\nStores collected: {{collected}}, not collected: {{not_collected}}.\n\nOpen review: {{link}}',
    },
    button: null,
    canDisable: true,
  },
  {
    event: NotificationEvent.ExportReady,
    variables: ['name', 'link'],
    subject: {
      ru: 'Выгрузка готова: {{name}}',
      uz: 'Eksport tayyor: {{name}}',
      en: 'Export ready: {{name}}',
    },
    body: {
      ru: 'Выгрузка «{{name}}» готова.\n\nСкачать: {{link}}',
      uz: '«{{name}}» eksporti tayyor.\n\nYuklab oliş: {{link}}',
      en: 'The export “{{name}}” is ready.\n\nDownload: {{link}}',
    },
    button: null,
    canDisable: true,
  },
  {
    event: NotificationEvent.OperatorLoginDenied,
    variables: ['operator', 'phone', 'invited_phone', 'link'],
    subject: {
      ru: 'Отказ во входе: {{operator}}',
      uz: 'Kiriş rad etildi: {{operator}}',
      en: 'Login denied: {{operator}}',
    },
    body: {
      ru: 'Оператор {{operator}} открыл приглашение, но поделился номером {{phone}}, а приглашение выписано на {{invited_phone}}. Вход не выполнен.\n\nЕсли номер сменился — выпустите новое приглашение: {{link}}',
      uz: 'Operator {{operator}} taklifni oçdi, lekin {{phone}} raqamini yubordi, taklif esa {{invited_phone}} raqamiga berilgan. Kiriş amalga oşmadi.\n\nRaqam özgargan bölsa — yangi taklif yarating: {{link}}',
      en: 'Operator {{operator}} opened the invitation but shared {{phone}}, while the invitation is for {{invited_phone}}. Login denied.\n\nIf the number has changed, issue a new invitation: {{link}}',
    },
    button: null,
    canDisable: true,
  },
];
