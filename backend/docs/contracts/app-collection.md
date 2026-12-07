# Контракт: сбор цен в Mini App (S3)

Зафиксирован координатором до реализации. Mini App (WA-3.*) работает по нему на моках, бэкенд (BE-3.01…3.09) реализует его один в один и описывает в Swagger. Поля S4 (аналог, базар, промо, фото) добавятся без поломки: только новыми необязательными полями. Менять — только через координатора.

Базовый путь `/api/v1/app`, авторизация `Authorization: Bearer` (сессия Mini App, `app-auth.md`). Ошибки — единый формат `{code, message_ru, message_uz, message_en, details}`. Закупочная цена, объём продаж и оборот в `/app` не уходят никогда.

## Блокировка маркета

- Один маркет + корзина в волне — один оператор; у оператора — один активный маркет (ТЗ §7, правила 1–2).
- Активность — любая запись строки (`PATCH /rows/{id}`, `POST /rows/actual`) и `take`. Она сдвигает `expires_at = now + lock_duration` (параметр `lock_timeout_minutes`, 180). Чтение активностью не считается.
- За `lock_reminder_minutes` (15) до `expires_at` — напоминание в бот; в `expires_at` маркет освобождается сам, данные сохраняются.

## GET /tasks

Мои задания и (если включён параметр `free_store_choice_enabled`) свободные маркеты активных волн моего региона.

```json
{
  "active_task_id": "0194…",
  "assigned": [ AppTask ],
  "free": [ AppTask ],
  "lock_duration_minutes": 180,
  "lock_reminder_minutes": 15
}
```

`AppTask`:

| Поле | Тип | Описание |
| --- | --- | --- |
| `id` | uuid | задание (маркет × корзина в волне) |
| `wave` | `{ id, number: "2026-W51", starts_at, ends_at }` | `ends_at` — срок сбора |
| `basket` | `{ id, code, name }` | |
| `store` | `{ id, name, chain_name, kind: "chain" \| "bazaar", address: string \| null }` | |
| `status` | `MarketStatus` | `not_started`, `in_progress`, `collected`, `rework`, `approved`, `not_collected` |
| `progress` | `{ done, total, attention, rework }` | `done` — строки не в `not_marked` |
| `lock` | `{ is_mine, locked_by_name: string \| null, locked_at, expires_at, last_activity_at } \| null` | `locked_by_name` — только имя, без контактов |
| `assignment` | `"permanent" \| "one_time" \| "free"` | |
| `action` | `"start" \| "continue" \| "fix" \| "open" \| "busy"` | кнопка на карточке (макет Tasks) |

Сортировка: активный маркет, затем «На доработке», «Не начат», остальные; внутри — по сроку волны.

## POST /tasks/{id}/take

Тело `{ "release_current": false }`. `true` — атомарно освободить текущий маркет и взять этот (макет TasksSwitch «Освободить и перейти»).

| Код | `code` | Когда | `details` |
| --- | --- | --- | --- |
| 200 | — | взят (или уже мой — повтор безопасен) | `AppTask` |
| 409 | `TASK_LOCKED` | занят другим (макет StateBusy) | `{ "locked_by_name": "Шахзод Р.", "done": 64, "total": 120, "expires_at": "…" }` |
| 409 | `OPERATOR_HAS_ACTIVE_TASK` | у меня уже есть маркет, `release_current=false` | `{ "active_task": { "id", "store_name", "done", "total" } }` |
| 403 | `TASK_NOT_AVAILABLE` | не назначен мне и свободный выбор выключен, другой регион | `{}` |
| 410 | `WAVE_CLOSED` | волна закрыта | `{}` |

## POST /tasks/{id}/release

Тело `{}` → 204, повтор безопасен. Освободить можно только свой маркет (иначе 409 `TASK_NOT_LOCKED_BY_YOU`). Данные сохраняются, статус маркета остаётся `in_progress`, если что-то внесено, иначе `not_started`.

## POST /tasks/{id}/finish

Не в S3 (WA-4.07 / BE-4.07). Зарезервировано.

## GET /tasks/{id}/rows

Все строки задания одним ответом (до ~500, без пагинации — Mini App виртуализирует). Фильтры необязательны: `category_id`, `status` (через запятую), `q` (название, код SAP, EAN). Отвечает ≤ 2 с на 300 SKU.

```json
{
  "task": AppTask,
  "categories": [{ "id": "…", "name": "Молочные продукты", "total": 24, "done": 10 }],
  "rows": [ AppRow ]
}
```

`AppRow`:

| Поле | Тип | Описание |
| --- | --- | --- |
| `id`, `version` | uuid, int | `version` — для оптимистичной блокировки |
| `category_id` | uuid | |
| `sku` | `{ id, code, name, pack: { qty, unit } \| null, spec: string \| null, ean: string \| null }` | `spec` — «Что искать» |
| `status` | `RowStatus` | `not_marked`, `actual`, `entered`, `attention`, `rework`, `office_checked` |
| `availability` | `"in" \| "oos" \| "analog" \| null` | `analog` — с S4 |
| `shelf_price`, `regular_price` | int сум \| null | цена на полке и регулярная (без акции) |
| `is_promo` | boolean | `shelf_price < regular_price` |
| `comment` | string \| null | комментарий оператора |
| `warnings` | `("price_deviation" \| "extra_zero")[]` | |
| `photo_requested` | boolean | есть предупреждение — просим фото ценника (фото — S4) |
| `previous` | `{ shelf_price, regular_price, collected_at } \| null` | прошлая утверждённая цена этого SKU в этом маркете |
| `office_comment` | string \| null | причина возврата «На доработке» |
| `editable` | boolean | `false` для `office_checked` и если маркет не за мной |

## PATCH /rows/{id}

Заголовок `Idempotency-Key` (uuid) обязателен — повтор с тем же ключом и телом отдаёт тот же ответ (офлайн-досылка S4).

```json
{ "version": 3, "availability": "in", "shelf_price": 14500, "regular_price": 16900, "comment": null }
```

- `availability = "in"` → `shelf_price` обязательна (> 0, целое); `regular_price` необязательна, но если есть — `≥ shelf_price`.
- `availability = "oos"` → цены не передаются (сбрасываются), строка не идёт в PI.
- Ответ 200 — обновлённая `AppRow`: статус `entered` или `attention` (если есть `warnings`).

| Код | `code` | Когда | `details` |
| --- | --- | --- | --- |
| 409 | `ROW_VERSION_CONFLICT` | `version` устарела | `{ "row": AppRow }` — актуальная строка |
| 409 | `TASK_NOT_LOCKED_BY_YOU` | маркет не взят мной (истёк, освободил) | `{ "task_id": "…" }` |
| 409 | `ROW_LOCKED_BY_OFFICE` | строка «Проверено офисом» (ТЗ §7, правило 3) | `{}` |
| 422 | `VALIDATION_FAILED` | нет цены при «Есть», регулярная < цены на полке | ошибки по полям |
| 400/409/422 | `IDEMPOTENCY_*` | по `api-conventions.md` | |

## POST /rows/actual

«✓ Актуально» для одной или нескольких строк и «Остальные N в категории — актуальны».

```json
{ "task_id": "…", "row_ids": ["…"] }
{ "task_id": "…", "category_id": "…", "only_not_marked": true }
```

Ставит `status = actual`, `availability = in`, цены = `previous` (без предупреждений). Строки без прошлой цены, `office_checked` и чужие пропускаются. Заголовок `Idempotency-Key` обязателен.

```json
{ "updated": [{ "id": "…", "status": "actual", "version": 4 }], "skipped": [{ "id": "…", "reason": "no_previous_price" }] }
```

`reason`: `no_previous_price`, `office_checked`, `not_found`.

## Предупреждения (ТЗ §4, §7)

- `price_deviation` — `|shelf_price − previous.shelf_price| / previous.shelf_price > price_deviation_threshold_percent` (30%).
- `extra_zero` — цена в `price_ratio_review_threshold` раз (параметр, в сиде «в 2 раза») и более выше или ниже прошлой («похоже на лишний ноль»).
- `our_price_gap` (S4, BE-4.12) — цена (аналог — за нашу фасовку, базар — средняя) в `price_ratio_review_threshold` раз и более выше или ниже цены Korzinka: цены парного зонального магазина, иначе РЦ из корзины. Ловит опечатку и в первой волне. Цену Korzinka API оператора не отдаёт — Mini App показывает текст без чисел.
- Есть предупреждение → статус `attention`, `photo_requested = true`. Сохранение не блокируется.

## S4 · Аналог, базар, промо (добавлено без поломки)

`PATCH /rows/{id}` принимает дополнительно (все поля необязательные):

- `availability: "analog"` + `analog: { brand, pack_qty, pack_unit: g|kg|ml|l|pcs, description? }` и `shelf_price` — цена аналога за его упаковку. Сервер считает `price_per_our_pack` — цену в пересчёте на нашу фасовку (900 г за 29 900 → 33 222,22 за 1 кг); разные величины (кг и шт) — `null`. Предупреждения у аналога — по этой цене.
- `bazaar: { min_price, max_price }` — только в маркетах вида `bazaar` (иначе 422 по полю `bazaar`); вместо `shelf_price`, цена на полке = средняя. `min_price ≤ max_price`.
- `promo: { type_id?, discount_percent?, until?, note? }` — механика из `GET /app/promo-types` (скрытая или архивная — 422 по `promo.type_id`). Строка промо, если полка ниже регулярной или выбрана механика.

`AppRow` дополнительно: `analog`, `price_per_our_pack`, `bazaar { min_price, max_price, avg_price }`, `promo { type_id, discount_percent, until, note }` — `null`, если не задано.

`GET /app/promo-types` → `{ items: [{ id, code, name_ru, name_uz, name_en, paid_qty, free_qty, input_fields }] }`.

## S4 · Завершить сбор

`POST /tasks/{id}/finish` → 200 `FinishSummary { task_id, status: "collected", total, marked, not_marked, warnings, photos, duration_minutes }`. Можно с неотмеченными строками. Маркет «Собрано», блокировка снимается (`task.released` с `reason: "finished"`), в бот уходит `collection.summary`. Повтор тем же оператором — та же сводка. Маркет не мой — 409 `TASK_NOT_LOCKED_BY_YOU`.

## S4 · Фото

`POST /photos` (multipart/form-data): `file` (JPEG/PNG/WebP — Mini App сжимает снимок в JPEG сам, до `PHOTO_MAX_UPLOAD_BYTES`, иначе 413), `client_photo_id` (uuid с телефона), `row_ids` (uuid через запятую, 1–50, все из одного маркета), `taken_at?` (ISO 8601).

- Маркет должен быть взят мной (последняя блокировка моя, маркет не принят офисом), иначе 409 `TASK_NOT_LOCKED_BY_YOU`. Строки из разных маркетов — 422 `VALIDATION_FAILED` по `row_ids`. Не картинка — 422 `PHOTO_FILE_INVALID`.
- Повтор с тем же `client_photo_id` не создаёт дубль: возвращает уже загруженное фото и дописывает новые строки.
- Сервер поворачивает по EXIF, уменьшает до параметра `photo_max_dimension_px`, хранит JPEG и превью 400 px.

Ответ 200 `Photo { id, client_photo_id, row_ids, url, thumb_url, width, height, taken_at }`.

`AppRow.photos: [{ id, url, thumb_url }]`. Ссылки подписаны и живут `PHOTO_LINK_TTL_SECONDS` (15 мин): `GET /api/v1/files/photos/{id}/{full|thumb}?exp=&sig=` без сессии, подходит для `<img>`. Неверная или устаревшая подпись — 403 `PHOTO_LINK_INVALID` (перезапросите строку, чтобы получить свежие ссылки); файл удалён по сроку хранения — 410 `GONE`.

## S4 · Офлайн-синхронизация

`POST /sync/rows` `{ items: [{ key, row_id, saved_at, change }] }` — до 100 изменений, по порядку; `change` — тело `PATCH /rows/{id}`. Ответ 200 `{ results: [{ key, row_id, status, conflict_reason, marked, row, error }] }`.

- `key` — тот же ключ идемпотентности, что у PATCH этой правки: повтор пакета или правка, уже дошедшая обычным PATCH (ответ потерялся), дают `applied` без дубля.
- Блокировка моя — как PATCH (продлевается). Строка принята офисом или версия не совпала — `conflict` (`office_checked` / `row_changed`), `marked: false`.
- Блокировка истекла: применяется, если маркет свободен или снова мой, не принят и строку никто не менял. Иначе `conflict`, `marked: true` (`office_checked`, `row_changed`, `task_taken`, `task_closed`): строка не меняется, получает `offline_conflict_at`, присланные значения — в истории с `action: offline_conflict`.
- Маркет, который оператор никогда не брал, — `rejected` + `TASK_NOT_LOCKED_BY_YOU`. Изменение, не прошедшее схему, отклоняет весь пакет (422).
- Время ввода — `saved_at` (не позже сервера), источник в истории — `offline_sync`.
- Телефон: схлопывает правки одной строки в одно изменение; удаляет из очереди всё, кроме сетевых сбоев и 5xx; по `conflict` показывает `row`. Фото — `POST /photos` с `client_photo_id` после строк.
