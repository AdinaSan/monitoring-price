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
      uz: 'Tekshiruv kutmoqda: doʻkonlar {{markets}}, qatorlar {{rows}}',
      en: 'Awaiting review: {{markets}} stores, {{rows}} rows',
    },
    body: {
      ru: 'Доброе утро!\n\nНа {{date}} ждут проверки:\nмаркетов — {{markets}}, строк — {{rows}}.\nРегионы: {{regions}}.\n\nОткрыть проверку: {{link}}',
      uz: 'Xayrli tong!\n\n{{date}} holatiga tekshiruv kutmoqda:\ndoʻkonlar — {{markets}}, qatorlar — {{rows}}.\nHududlar: {{regions}}.\n\nTekshiruvni ochish: {{link}}',
      en: 'Good morning!\n\nAs of {{date}}, awaiting review:\nstores — {{markets}}, rows — {{rows}}.\nRegions: {{regions}}.\n\nOpen review: {{link}}',
    },
    button: null,
    canDisable: true,
  },
  {
    event: NotificationEvent.WaveCollected,
    variables: [
      'wave',
      'basket',
      'region',
      'collected',
      'not_collected',
      'link',
    ],
    subject: {
      ru: 'Волна {{wave}} · {{basket}} собрана — {{region}}',
      uz: '{{wave}}-davr · {{basket}} yigʻildi — {{region}}',
      en: 'Wave {{wave}} · {{basket}} collected — {{region}}',
    },
    body: {
      ru: 'Волна {{wave}} корзины {{basket}} в регионе «{{region}}» собрана.\nСобрано маркетов: {{collected}}, не собрано: {{not_collected}}.\n\nОткрыть проверку: {{link}}',
      uz: '«{{region}}» hududida {{basket}} savatining {{wave}}-davri yigʻildi.\nYigʻilgan doʻkonlar: {{collected}}, yigʻilmagan: {{not_collected}}.\n\nTekshiruvni ochish: {{link}}',
      en: 'Wave {{wave}} of basket {{basket}} in “{{region}}” is collected.\nStores collected: {{collected}}, not collected: {{not_collected}}.\n\nOpen review: {{link}}',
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
      uz: '«{{name}}» eksporti tayyor.\n\nYuklab olish: {{link}}',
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
      uz: 'Kirish rad etildi: {{operator}}',
      en: 'Login denied: {{operator}}',
    },
    body: {
      ru: 'Оператор {{operator}} открыл приглашение, но поделился номером {{phone}}, а приглашение выписано на {{invited_phone}}. Вход не выполнен.\n\nЕсли номер сменился — выпустите новое приглашение: {{link}}',
      uz: 'Operator {{operator}} taklifni ochdi, lekin {{phone}} raqamini yubordi, taklif esa {{invited_phone}} raqamiga berilgan. Kirish amalga oshmadi.\n\nRaqam oʻzgargan boʻlsa — yangi taklif yarating: {{link}}',
      en: 'Operator {{operator}} opened the invitation but shared {{phone}}, while the invitation is for {{invited_phone}}. Login denied.\n\nIf the number has changed, issue a new invitation: {{link}}',
    },
    button: null,
    canDisable: true,
  },
];
