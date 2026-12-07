# @pm/design-system

Токены, шрифты Korzinka, логотип и тема **Tailwind CSS 4** дизайн-системы «Мониторинг цен · Korzinka».
Источник правды — `docs/Мониторинг цен/tokens.json` (копия лежит в `src/tokens.json`), дополнения кита — `src/tokens.kit.json`.
Всё в `src/generated/` собирается скриптом, руками не правится.

## Подключение в приложении (admin, web-app)

1. Зависимость в `package.json` приложения (кит `@pm/ui` тянет тему сам, но CSS подключается явно):

   ```bash
   bun add @pm/design-system@workspace:* @pm/ui@workspace:*
   bun add -d tailwindcss @tailwindcss/vite
   ```

2. `vite.config.ts` — плагин `@tailwindcss/vite`.

3. Главный CSS приложения (`src/app/styles/index.css`), строго в этом порядке:

   ```css
   @import "tailwindcss";
   @import "@pm/design-system/theme.css"; /* токены + @font-face + @theme + base */
   @import "@pm/ui/styles.css";           /* tw-animate-css + @source для классов кита */
   ```

   `@pm/ui/styles.css` уже содержит `@source "./"` — Tailwind сканирует классы компонентов кита
   из `shared/ui/src`. Свой `src` приложения Tailwind находит сам (автоопределение от корня проекта).
   Если приложение подключает файлы вне своего корня, добавьте `@source "<путь>";` в этот же CSS.

4. Фон страницы задаёт приложение: админка — `bg-bg-page`, Mini App — `bg-surface-1` (по умолчанию у `body`).

## Что даёт тема

Палитра, радиусы, кегли, шрифты, тени и брейкпоинты Tailwind по умолчанию **сброшены**: `bg-red-500`, `shadow-md`,
`rounded-lg`, `text-sm` не существуют. Доступны только токены.

| Группа | Классы | Пример |
| --- | --- | --- |
| Цвета (все 144 токена) | `bg-*`, `text-*`, `border-*`, `fill-*`, `stroke-*` + имя токена | `bg-surface-2`, `text-ink`, `text-text-secondary`, `border-border-strong`, `bg-status-rework-bg text-status-rework-fg`, `text-delta-up`, `bg-chart-1`, `bg-positive-95` |
| Типографика | `text-<стиль>` = кегль + интерлиньяж + жирность + трекинг | `text-page-title` 64/700, `text-profile-title` 48, `text-section-title` 24, `text-kpi` 28, `text-app-title` 22/700, `text-price-input` 28, `text-item` 16, `text-body` 14, `text-body-strong` 14/700, `text-button` 15/700, `text-label` 12, `text-th` 12/700, `text-tag` 12/700, `text-caption` 11 |
| Жирность | `font-normal` 400, `font-bold` 700 | Medium/SemiBold в шрифте нет |
| Сетка 4px | `p-1`…`p-12`, `gap-*`, `m-*` (шаг 4px) | `p-4` = `space-4` = 16px, `gap-6` = 24px |
| Зона нажатия | `min-h-tap`, `size-tap` (44px) | |
| Размеры компонентов (`--spacing-*`) | `h-/w-/size-/min-h-/max-w-` + имя | `min-h-control-sm` 36, `min-h-control-md` 44, `min-h-control-lg` 52, `min-h-field` 56, `min-h-sku-row` 72, `size-icon` 20, `size-icon-sm` 16, `size-icon-xs` 14, `size-avatar-md` 36, `w-sidebar` 280, `w-panel` 360, `max-w-modal` 480, `max-h-sheet-max` 90dvh, `h-header` 64 |
| Радиусы | `rounded-tag` 6, `rounded-field` 10, `rounded-card` 12, `rounded-modal` 16, `rounded-pill` | `rounded-t-modal` — верх шторки |
| Брейкпоинты | `sm:` 640, `md:` 768, `lg:` 1024, `xl:` 1280, `2xl:` 1440 | `md:` — граница мобильного и десктопного поведения |
| Утилиты | `tnum` (табличные цифры, `.kz-num`), `focus-ring`, `focus-ring-inset`, `pb-safe`, `pt-safe`, `bottom-safe` | `focus-visible:focus-ring`, `pb-safe` у нижней панели Mini App |

Mobile-first: пишем мобильный вид без префикса, десктоп — через `md:`/`lg:`.

## Токены в JS

```ts
import { colors, typography, sizes, breakpointsPx, MOBILE_BREAKPOINT_PX, MOBILE_MEDIA_QUERY } from "@pm/design-system";

// Графики и SVG-атрибуты, где var() не работает:
const series = [colors["chart-1"], colors["chart-2"], colors["chart-3"]];
```

CSS-переменные с именами дизайн-системы (`var(--ink)`, `var(--space-4)`, `var(--text-body)` — шорткат `font`,
`var(--size-control-lg)`) доступны глобально — для редких мест вне Tailwind.

## Файлы пакета

| Экспорт | Что |
| --- | --- |
| `@pm/design-system/theme.css` | Всё сразу: токены, шрифты, `@theme`, base-слой, утилиты |
| `@pm/design-system/tokens.css` | Только CSS-переменные (без Tailwind) |
| `@pm/design-system/fonts.css` | Только `@font-face`: Korzinka (Light, Regular, Italic, Bold, Black) и Korzinka UZ (BoldItalic, ExtraBoldItalic — акцентные заголовки, `--font-display`) |
| `@pm/design-system/tokens.json`, `tokens.kit.json` | Исходные токены |
| `@pm/design-system/assets/korzinka-logo.png` | Логотип (в React — компонент `Logo` из `@pm/ui`) |
| `@pm/design-system/fonts/*` | Файлы шрифта |
| `@pm/design-system` | Значения токенов в TS |

Шрифт: стек `"Korzinka", "Golos Text", "Helvetica Neue", Arial, sans-serif` — запасные подставляются, только если файлы не загрузились.
Узбекский — новый алфавит: Ö ö, Ğ ğ, Ş ş, Ç ç (буквы есть во всех начертаниях Korzinka 12.2026); тутуқ ʼ — U+02BC.

## Обновление токенов

```bash
bun run tokens:sync   # скопировать свежий tokens.json из docs/ и пересобрать
bun run tokens        # пересобрать из src/tokens.json + src/tokens.kit.json
bun run build         # tokens + typecheck
bun run lint
```

Новые размеры компонентов добавляем в `src/tokens.kit.json` (с `usage`), а не произвольными значениями в классах.

## Правки относительно `docs/Мониторинг цен`

Концепт и цвета не менялись. Выровнено то, что в `components/bundle.css` расходилось с токенами:

- Размеры, которые были «магическими» px в bundle.css (кнопки 36/44/52, поле 56, строка SKU 72, аватары 28/36/88,
  иконки 14/16/20, миниатюры 32/64, панели 280/360, окно 480), вынесены в именованные токены `tokens.kit.json`.
- Кегли вне шкалы приведены к шкале: 13px (малая кнопка, сегмент, текст прогресса) → `body`/`body-strong` 14px,
  10px (пометка «этап 3») → `caption` 11px; аватар 13/30px → `body` 14 / `kpi` 28.
- Сегмент: внутренний отступ 3px → 4px (сетка), радиус активного сегмента 8px → `radius-tag` 6px (концентрично `radius-field` 10px),
  высота опции 38 → 36px — общая высота дорожки остаётся 44px = `tap-min`.
- Баннер «Нет связи»: в tokens.json он указан на `warning-surface`, в README компонента и во всех макетах Mini App —
  нейтральный `surface-2`. Выбран вариант макетов (жёлтый остаётся только для предупреждения о цене).
- Брейкпоинт `2xl` = 1440px (артборд админки) вместо 1536px Tailwind.
- Добавлены токены, которых не было: `focus-ring-width/offset` 2px, `sheet-handle` 40×4, `sheet-max` 90dvh, `modal-lg` 640px, `popover` 280px.
