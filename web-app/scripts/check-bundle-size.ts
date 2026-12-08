import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

/**
 * Проверка размера бандла (WA-6.02): после `bun run build` падает, если стартовый JS-чанк или весь JS
 * (gzip) вышли за бюджет. Бюджеты взяты из замера после разбиения по экранам с запасом ~9%:
 * стартовый чанк 292 КиБ, весь JS 376 КиБ (до разбиения: один чанк 369 КиБ). Выросли — сначала ищем причину (новый тяжёлый импорт в
 * стартовом пути, ленивый экран стал статическим), и только потом поднимаем число.
 */
const DIST_DIR = "dist";
const ENTRY_BUDGET_KIB = 320;
const TOTAL_BUDGET_KIB = 410;
const DECODER_BUDGET_KIB = 20;
const DECODER_CHUNK = /^zxing-decoder-.+\.js$/;
const BYTES_PER_KIB = 1024;
const GZIP_LEVEL = 9;

const ENTRY_SCRIPT = /<script[^>]*type="module"[^>]*src="\/?([^"]+\.js)"/;

function gzipKib(path: string): number {
  return gzipSync(readFileSync(path), { level: GZIP_LEVEL }).length / BYTES_PER_KIB;
}

function entryChunk(): string {
  const html = readFileSync(join(DIST_DIR, "index.html"), "utf8");
  const match = ENTRY_SCRIPT.exec(html);
  if (!match?.[1]) throw new Error(`В ${DIST_DIR}/index.html не найден стартовый скрипт`);
  return match[1];
}

const assets = readdirSync(join(DIST_DIR, "assets")).filter((name) => name.endsWith(".js"));
const entryPath = entryChunk();
const entryKib = gzipKib(join(DIST_DIR, entryPath));
const decoderAssets = assets.filter((name) => DECODER_CHUNK.test(name));
const appAssets = assets.filter((name) => !DECODER_CHUNK.test(name));
const sumKib = (names: string[]): number =>
  names.reduce((sum, name) => sum + gzipKib(join(DIST_DIR, "assets", name)), 0);
const totalKib = sumKib(appAssets);
const decoderKib = sumKib(decoderAssets);

const failures: string[] = [];
if (entryKib > ENTRY_BUDGET_KIB) {
  failures.push(
    `стартовый чанк ${entryPath}: ${entryKib.toFixed(1)} КиБ > ${ENTRY_BUDGET_KIB} КиБ`,
  );
}
if (totalKib > TOTAL_BUDGET_KIB) {
  failures.push(`весь JS: ${totalKib.toFixed(1)} КиБ > ${TOTAL_BUDGET_KIB} КиБ`);
}
if (decoderKib > DECODER_BUDGET_KIB) {
  failures.push(`декодер штрихкодов: ${decoderKib.toFixed(1)} КиБ > ${DECODER_BUDGET_KIB} КиБ`);
}

console.log(
  `Стартовый чанк: ${entryKib.toFixed(1)} / ${ENTRY_BUDGET_KIB} КиБ gzip, ` +
    `весь JS (${appAssets.length} чанков): ${totalKib.toFixed(1)} / ${TOTAL_BUDGET_KIB} КиБ gzip, ` +
    `декодер штрихкодов (${decoderAssets.length}): ${decoderKib.toFixed(1)} / ${DECODER_BUDGET_KIB} КиБ gzip`,
);
if (failures.length > 0) {
  console.error(`Бюджет бандла превышен:\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
