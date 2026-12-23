/**
 * Сжимает файлы сборки заранее: рядом с каждым появляются .br и .gz, Caddy отдаёт их как есть.
 * Запуск: node docker/caddy/precompress.mjs <каталог assets> [...]
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const COMPRESSIBLE = new Set([".js", ".css", ".svg", ".json", ".otf", ".ttf"]);
const MIN_BYTES = 1024;
const GZIP_LEVEL = 9;

for (const directory of process.argv.slice(2)) {
  let before = 0;
  let after = 0;
  for (const name of readdirSync(directory)) {
    if (!COMPRESSIBLE.has(extname(name))) continue;
    const path = join(directory, name);
    const content = readFileSync(path);
    if (content.length < MIN_BYTES) continue;
    const brotli = brotliCompressSync(content, {
      params: {
        [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
        [constants.BROTLI_PARAM_SIZE_HINT]: content.length,
      },
    });
    writeFileSync(`${path}.br`, brotli);
    writeFileSync(`${path}.gz`, gzipSync(content, { level: GZIP_LEVEL }));
    before += content.length;
    after += brotli.length;
  }
  console.log(`${directory}: ${before} -> ${after} байт (brotli)`);
}
