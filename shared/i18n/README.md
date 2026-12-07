# @pm/i18n

Словари интерфейса для Мониторинга цен Korzinka: русский (`ru`, мастер-язык), узбекский (`uz`) и английский (`en`).
Переводится только интерфейс. Источник строк: таблица «Строки интерфейса» в `docs/Мониторинг цен/README.md`.

## Структура

```
shared/i18n/
├── src/
│   ├── index.ts           # resources, Locale, LOCALES, DEFAULT_LOCALE, TranslationKey
│   ├── locales.test.ts    # тест паритета словарей (bun test)
│   └── locales/
│       ├── ru.json        # мастер: из него выводится тип ключей
│       ├── uz.json
│       └── en.json
├── tsconfig.json          # strict
└── package.json           # @pm/i18n, private, type: module
```

Ключи сгруппированы по смыслу во вложенные объекты, имя листа совпадает с исходным ключом из таблицы:

| Группа | Что внутри (примеры) |
|---|---|
| `nav` | разделы и вкладки: `monitoring`, `store`, `basket`, `wave`, `dashboard`, `review`, `sku_tab`, `store_tab` |
| `common` | общие действия и поля: `search`, `scan`, `edit`, `delete`, `export`, `finish`, `status`, `login` |
| `dashboard` | сводка по дням волны: `today`, `by_days`, `collect_by_day` |
| `status` | блокировка маркета: `available`, `busy`, `yours`, `released_in` |
| `row_status` | статусы строки по ТЗ §7: `not_marked`, `actual`, `entered`, `attention`, `rework`, `office_checked` |
| `market_status` | статусы маркета в волне: `not_started`, `in_progress`, `collected`, `rework`, `approved` |
| `units` | короткие единицы времени: `hours_short`, `minutes_short` |
| `sku` | карточка SKU: `shelf`, `regular`, `promo`, `availability`, `analog`, `name`, `brand` |
| `promo` | механика промо: `mech`, `m_disc`, `m_11`, `m_card` |
| `review` | проверка и причины возврата: `unchecked_left` (плюральные формы), `warn_price`, `reason_*` |
| `offline` | офлайн-режим: `offline`, `autosaved` |
| `errors` | запасные тексты сбоев клиента API: `network`, `unexpected`, `unknown` |

Всего 99 логических ключей в каждом языке (плюральная группа считается одним ключом).

## Использование

```ts
import { resources, type Locale, type TranslationKey, DEFAULT_LOCALE } from "@pm/i18n";

const dict = resources[locale];            // ru | uz | en
const key: TranslationKey = "review.unchecked_left"; // опечатка в ключе — ошибка компиляции
```

С i18next (если понадобится) словари передаются как `{ translation: resources.ru }` и т. п.

## Как добавить ключ

1. Добавить строку в таблицу `docs/Мониторинг цен/README.md` (если её там ещё нет).
2. Добавить ключ с переводом в **все три** файла `src/locales/ru.json`, `uz.json`, `en.json` в одну и ту же группу.
   Имя ключа (лист) совпадает в трёх файлах. Новая группа — только если она действительно новая по смыслу.
3. Запустить `bun test` в `shared/i18n`. Тест упадёт, если ключ есть не во всех языках, пуст, или не совпадают плейсхолдеры.
4. Тип `TranslationKey` обновляется сам из `ru.json`; ручной список ключей не ведётся.

## Правила узбекского (`uz`)

- Новый алфавит (12.2026): `Ö ö`, `Ğ ğ`, `Ş ş`, `Ç ç` вместо `Oʻ oʻ`, `Gʻ gʻ`, `Sh sh`, `Ch ch` («Topşiriqlar», «söm», «Özbekça»).
- Для разделительного апострофа в словах вроде `maʼlumot` использовать `ʼ` (U+02BC).
- Не использовать `ʻ`, ASCII-апостроф `'`, обратную кавычку `` ` `` и сочетания `sh`/`ch` — тест падает, если они есть (подстановки `{{…}}` не проверяются).
- Тексты берутся дословно из таблицы; при копировании проверять, что символы не заменились на `'`.

## Плейсхолдеры

Формат — i18next: `{{имя}}`. Плейсхолдеры в ключе должны совпадать во всех трёх языках (тест это проверяет).

| Ключ | Плейсхолдер | Пример (ru) |
|---|---|---|
| `status.released_in` | `{{minutes}}` — минуты до освобождения маркета | «Освободится через {{minutes}} мин» |
| `review.warn_price` | `{{threshold}}` — порог отклонения цены в %, из параметров системы | «…больше чем на {{threshold}}%…» |
| `review.unchecked_left_<форма>` | `{{count}}` — количество непроверенных строк (плюральная группа) | «Осталась непроверенная строка: {{count}}. …» |

### Плюральные формы

Ключ `review.unchecked_left` в JSON не хранится целиком, а разбит на формы по CLDR (суффиксы i18next):

| Язык | Формы |
|---|---|
| ru | `_one`, `_few`, `_many`, `_other` |
| uz | `_one`, `_other` |
| en | `_one`, `_other` |

В коде используется базовый ключ `review.unchecked_left` с параметром `count`, i18next сам выбирает форму. Тест проверяет, что у каждого языка есть ровно те формы, которые возвращает `Intl.PluralRules(lang).resolvedOptions().pluralCategories`. Поэтому для ru к `_one`, `_few`, `_many` обязательно добавлена `_other` (CLDR-категория для дробных чисел).

Значение «30%» в `warn_price` и пример комментария менеджера (`analyst_msg`) не относятся к строкам интерфейса: порог теперь параметр, а пример удалён из словарей.

## Команды

Запускать из `shared/i18n` (или с полным путём):

- `bun test` — тесты паритета и экспорта.
- `bunx tsc --noEmit -p shared/i18n` — проверка типов (strict).

## Форматтеры (`src/format/`)

Экспортируются из `@pm/i18n`. Без `Intl` для чисел и месяцев (одинаковый результат во всех рантаймах); `Intl` используется только для пересчёта в часовой пояс (по умолчанию `Asia/Tashkent`, параметр `timeZone`). Между числом и валютой — неразрывный пробел, минус — U+2212.

| Функция | ru · uz · en |
|---|---|
| `formatPrice(12900, l)` | `12 900 сум` · `12 900 söm` · `12,900 UZS` |
| `formatDate(d, l, "short")` | `26 окт` · `26-okt` · `Oct 26` (`"dateTime"` добавляет `, 14:05`) |
| `formatDateRange(a, b, l)` | `2–8 ноя` · `2–8-noy` · `Nov 2–8` |
| `formatCount(38, 100, l)` | `38 из 100` · `100 tadan 38 tasi` · `38 of 100` |
| `formatPercent(38, l)` | `38 %` · `38%` · `38%` |
| `formatDelta(v, l, {unit})` | `+12` / `−5`, unit: `number` · `percent` · `price` |
| `formatDuration(sec, l)` | `1ч 48м` · `1 soat 48 daq` · `1h 48m` |
