/**
 * Генерирует src/generated/{tokens.css, theme.css, tokens.ts} из src/tokens.json (копия дизайн-системы)
 * и src/tokens.kit.json (дополнения кита). Запуск: `bun run tokens`.
 * `bun run tokens:sync` сначала копирует свежий tokens.json из docs/Мониторинг цен/.
 */
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { emitTokensCss } from "./tokens/emit-css.ts";
import { emitThemeCss } from "./tokens/emit-theme.ts";
import { emitTokensTs } from "./tokens/emit-ts.ts";
import { loadTokens } from "./tokens/source.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src");
const out = join(src, "generated");
const docsTokens = join(root, "..", "..", "docs", "Мониторинг цен", "tokens.json");

if (process.argv.includes("--sync")) {
  copyFileSync(docsTokens, join(src, "tokens.json"));
}

const source = loadTokens(join(src, "tokens.json"), join(src, "tokens.kit.json"));
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "tokens.css"), emitTokensCss(source));
writeFileSync(join(out, "theme.css"), emitThemeCss(source));
writeFileSync(join(out, "tokens.ts"), emitTokensTs(source));
console.log(
  `tokens: ${source.colors.length} colors, ${source.typeStyles.length} type styles, ${source.sizes.length} sizes → ${out}`,
);
