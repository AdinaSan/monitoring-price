// @ts-check
import { defineConfig, globalIgnores } from 'eslint/config';
import { base, nest } from '@pm/eslint-config';

export default defineConfig(
  globalIgnores(['eslint.config.mjs', 'dist/**', 'coverage/**', 'drizzle/**']),
  base,
  ...nest({ tsconfigRootDir: import.meta.dirname }),
);
