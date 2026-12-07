import { MS_PER_HOUR } from '../../common/time/clock';
import {
  BYTES_PER_MEBIBYTE,
  XLSX_LIMITS,
} from '../../common/xlsx/xlsx.constants';
import { XlsxFileFailure } from '../../common/xlsx/xlsx.types';
import { IMPORT_SESSION_TTL_MS } from './imports.constants';

const MAX_MB = XLSX_LIMITS.MAX_FILE_BYTES / BYTES_PER_MEBIBYTE;
const TTL_HOURS = IMPORT_SESSION_TTL_MS / MS_PER_HOUR;

/** Общие части описаний эндпоинтов загрузки xlsx для Swagger. */
export const IMPORT_DOCS = {
  file: `Файл .xlsx (Excel 2007+), до ${MAX_MB} МБ и ${XLSX_LIMITS.MAX_DATA_ROWS} строк данных. Поле multipart — \`file\`.`,
  lifecycle: [
    '**Как устроена загрузка** (одинаково для справочника SKU и версий корзины):',
    '1. `POST …/imports` — файл проверяется целиком и построчно; ничего не записывается. Ответ — сессия загрузки (`draft`) со сводкой, сопоставлением колонок и первой страницей отчёта.',
    `2. \`GET …/imports/{importId}\` — страницы отчёта (\`page\`, \`page_size\`, \`filter=errors\` — только строки с ошибками). Сессия живёт ${TTL_HOURS} ч.`,
    '3. `POST …/imports/{importId}/apply` — запись одной транзакцией, только если ошибок нет (`can_apply = true`), иначе 409 `IMPORT_HAS_ERRORS`. Повтор безопасен: вернётся та же применённая сессия.',
    '4. `DELETE …/imports/{importId}` — отмена; отчёт удаляется.',
    '',
    `Файл целиком не принимается — 422 \`IMPORT_FILE_INVALID\`, причина в \`details.reason\`; больше ${MAX_MB} МБ — 413 \`PAYLOAD_TOO_LARGE\` (\`details.reason = file_too_large\`).`,
    'Замечания по строкам — `code` + `params` (тексты RU/UZ/EN — в описании схемы `ImportIssue`), с колонкой и адресом ячейки.',
  ].join('\n'),
  fileReasons: [
    'Файл не принят целиком. `details.reason`:',
    `- \`${XlsxFileFailure.FileMissing}\` — нет файла в поле \`file\`;`,
    `- \`${XlsxFileFailure.UnsupportedFormat}\` — не .xlsx; \`details.format\`: \`xls\`, \`xlsb\` (двоичная книга — пересохраните как .xlsx), \`xlsm\`, \`unknown\`;`,
    `- \`${XlsxFileFailure.FileEmpty}\` — пустой файл; \`${XlsxFileFailure.FileCorrupted}\` — повреждён или не книга Excel;`,
    `- \`${XlsxFileFailure.ArchiveTooLarge}\` — распакованный объём больше \`details.max_uncompressed_bytes\` (защита от zip-бомбы);`,
    `- \`${XlsxFileFailure.MissingColumns}\` — ни на одном листе нет обязательных колонок: \`details.missing\` (ключи), \`details.expected_headers\`;`,
    `- \`${XlsxFileFailure.DuplicateColumns}\` — колонка шаблона дважды: \`details.columns\`;`,
    `- \`${XlsxFileFailure.NoDataRows}\` — под заголовком нет данных; \`${XlsxFileFailure.TooManyRows}\` — больше \`details.max_rows\` строк.`,
  ].join('\n'),
  get: 'Повторное чтение сессии: сводка и страница отчёта. Отменённая — 410 `IMPORT_DISCARDED`, просроченная — 410 `IMPORT_EXPIRED`; чужого вида или другой корзины — 404.',
  discard: [
    'Отменяет непримененную загрузку: статус `discarded`, отчёт удаляется. Повтор и отмена просроченной безопасны (204).',
    '- Применённую отменить нельзя — 409 `IMPORT_ALREADY_APPLIED`.',
  ].join('\n'),
} as const;
