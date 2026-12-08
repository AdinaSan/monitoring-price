# Негативные сценарии — чек-лист приёмки (BE-6.01, CMN-6.06)

Источник — ТЗ, раздел 11 «Негативные сценарии». Каждая строка раздела → где проверяется → статус.

Как запускать:

| Набор | Команда | Где |
| --- | --- | --- |
| e2e бэкенда (PGlite, без Docker) | `cd backend && bun run test:e2e` | `backend/test/*.e2e-spec.ts` |
| unit бэкенда | `cd backend && bun run test` | `backend/src/**/*.spec.ts` |
| тесты бота | `cd bot && uv run pytest` | `bot/tests/` |
| e2e Mini App (Playwright, мок API) | `cd web-app && bun run test:e2e` | `web-app/e2e/` |
| e2e админки (Playwright) | `cd admin && bun run test:e2e` | `admin/e2e/` |

Новые наборы этой задачи: `negative-bot-access`, `negative-market-locks`, `negative-row-input`, `negative-review`, `negative-export-index` (все в `backend/test/`).

Статусы: **✅ авто** — поведение проверяется автотестом целиком; **✅ авто + ручная** — сервер проверен автотестом, экран — вручную по шагам ниже; **⏸ этап 2** — не реализовано, вне текущего этапа.

## Таблица

| # | Где | Сценарий | Автотесты (файл → тест) | Ручная проверка | Статус |
| --- | --- | --- | --- | --- | --- |
| 1 | Бот | Номер введён вручную, а не кнопкой | `bot/tests/test_contact_flow.py` → `test_manual_phone_explains_button`, `test_foreign_contact_is_rejected_without_backend_call` (чужой контакт не уходит в бэкенд) | Р-1 | ✅ авто + ручная |
| 2 | Бот | Номер не совпал с приглашением | `operator-access.e2e-spec.ts` → «a wrong phone is a mismatch: logged once, link revoked, retry answers the same»; `office-mail.e2e-spec.ts` → «a phone mismatch emails the manager of the region and the superadmin, not the approver»; unit `activation-decision.spec.ts`; `bot/tests/test_contact_flow.py` → `test_negative_results` | — | ✅ авто |
| 3 | Бот | Посторонний без приглашения | `operator-access-rules.e2e-spec.ts` → «answers the bot about strangers without data»; `bot/tests/test_silence.py` → `test_stranger_answered_once_then_silent_to_everything`; `bot/tests/test_dispatch.py` → `test_start_update_gets_localized_stranger_reply` | — | ✅ авто |
| 4 | Бот | Ссылка устарела (72 ч) или уже использована | `negative-bot-access.e2e-spec.ts` → «a link older than 72 h is expired: no sign-in, the rejection is logged», «a used link opened from another Telegram account is refused as used»; `operator-access.e2e-spec.ts` → «manager reissues the link; the old one stays dead»; `bot/tests/test_contact_flow.py` → `test_expired_or_used_on_activation` | Р-2 | ✅ авто + ручная |
| 5 | Бот | Доступ отключён офисом | `negative-market-locks.e2e-spec.ts` → «access disabled by the office: Mini App closed, the active market released, data kept»; `operator-access.e2e-spec.ts` → «manager revokes: Mini App gets OPERATOR_REVOKED at once, bot sees revoked»; `bot/tests/test_silence.py` → `test_revoked_user_start_then_silence` | Р-3 | ✅ авто + ручная |
| 6 | Mini App | Нет связи: ввод продолжается, «Не отправлено: N», отправка при появлении связи | `app-rows-sync.e2e-spec.ts` → «with my lock: applies the queue once, a replayed batch or a lost PATCH response makes no duplicates»; `web-app/e2e/offline.e2e.ts` → «цена сохраняется на телефоне и уходит на сервер, когда связь вернулась» (плашка «Нет связи», счётчик «Не отправлено: 1», после связи — исчезает) | Р-4 (на телефоне) | ✅ авто + ручная |
| 7 | Mini App | Маркет занят другим оператором: кто, сколько собрано, когда освободится | `negative-market-locks.e2e-spec.ts` → «a market held by another operator: who, how much is collected and when it is released» (`TASK_LOCKED`, `details`: имя «Шахзод Р.», `done`/`total`, `expires_at`); `app-tasks.e2e-spec.ts` → «a free market taken by A is «Занят» for B (free choice on)» | Р-5 | ✅ авто + ручная |
| 8 | Mini App | Второй маркет при занятом первом | `app-tasks.e2e-spec.ts` → «a second market needs release_current» (`OPERATOR_HAS_ACTIVE_TASK` с текущим маркетом, взятие с `release_current`) | Р-6 | ✅ авто + ручная |
| 9 | Mini App | Блокировка истекла: сообщение, данные сохранены, взять снова, если свободен | `negative-market-locks.e2e-spec.ts` → «lock expired: writes are refused, entered data is kept, the free market can be taken again», «lock expired and another operator took the market: retake is refused with the holder»; `app-tasks.e2e-spec.ts` → «a market without activity for the timeout is released by the tick»; `web-app/e2e/lock-lost.e2e.ts` → «блокировка истекла: экран «Блокировка истекла», «Занять маркет снова» возвращает к списку» | — | ✅ авто |
| 10 | Mini App | Блокировка истекла без связи: строки с пометкой, при конфликте приоритет у офиса | `app-rows-sync.e2e-spec.ts` → «lock expired offline, market still free: the entry is applied with the phone time», «lock expired and the office changed the row: office wins, the row is marked, values kept in history», «lock expired and another operator took the market: conflict task_taken»; unit `offline-conflict.spec.ts` | — | ✅ авто |
| 11 | Mini App | Цена отличается больше порога или «лишний ноль» | `app-rows-write.e2e-spec.ts` → «price ×10 → «Внимание» with both warnings, lock prolonged, market in progress» (`photo_requested = true`), «a normal price within the threshold → «Внесено» without warnings»; `app-rows-our-price.e2e-spec.ts` → «first wave without a previous price: ×10 typo is caught against the basket price»; unit `price-warnings.spec.ts`; `web-app/e2e/card.e2e.ts` → «цена далеко от прошлой: предупреждение «Проверьте цену» и статус «Внимание»» | — | ✅ авто |
| 12 | Mini App | Пустая цена при «Есть» | `negative-row-input.e2e-spec.ts` → ««Есть» without a price is a validation error; the row stays not entered»; `app-rows-write.e2e-spec.ts` → «rejects «Есть» without a price and regular < shelf» | Р-7 | ✅ авто + ручная |
| 13 | Mini App | Базар: мин. больше макс. | `negative-row-input.e2e-spec.ts` → «bazaar: min greater than max is refused and no average is stored», «bazaar: a valid range stores the average as the shelf price»; `app-rows-details.e2e-spec.ts` → «a price range outside a bazaar → 422» | Р-8 | ✅ авто + ручная |
| 14 | Mini App | Пустой поиск: «Ничего не найдено», «Сбросить» и «Сканировать» | `negative-row-input.e2e-spec.ts` → «a search without matches answers an empty list, not an error»; `web-app/e2e/collection.e2e.ts` → «поиск по названию и по коду SAP, «Сбросить поиск» возвращает список» (пустое состояние и сброс) | Р-9 | ✅ авто (кнопка «Сканировать» — ⏸ этап 2) |
| 15 | Сканер | Штрихкод не найден | — | — | ⏸ этап 2, не реализовано |
| 16 | Админка | Неверный пароль: сообщение, после 5 попыток блокировка на 15 минут | `admin-auth.e2e-spec.ts` → «counts down attempts_left and locks after 5 failures with Retry-After», «treats unknown logins exactly like known ones and logs them without a user id»; `rate-limit.e2e-spec.ts` → «login: after RATE_LIMIT_AUTH_MAX attempts — 429 TOO_MANY_REQUESTS with Retry-After»; `admin/e2e/auth.e2e.ts` → «неверный пароль — понятная ошибка, вход не выполнен» | Р-10 | ✅ авто + ручная |
| 17 | Админка | Нет доступа (учётная запись отключена или без роли) | `admin-auth.e2e-spec.ts` → «denies a disabled account with the superadmin contact, only after the right password», «denies a user without an office role with reason no_role»; `admin-users.e2e-spec.ts` → «disables a user softly: sessions end and login is denied»; `admin-access.e2e-spec.ts` → «shows a manager only assigned regions and rejects a foreign one with 403»; `admin/e2e/auth.e2e.ts` → «утверждающему недоступны настройки — экран «Нет прав доступа»» | Р-11 | ✅ авто + ручная |
| 18 | Админка | Два менеджера правят одну строку: второй получает 409 и видит актуальную версию | `negative-review.e2e-spec.ts` → «two managers fix the same row: the second gets 409 with the current version»; `review.e2e-spec.ts` → «accepts with a price fix (edit + accept in history); a stale version is 409», «cannot send while rows are in rework; accepting the last one restores «collected»» (повтор в «Принять выбранные» → `conflict`) | Р-12 | ✅ авто + ручная |
| 19 | Админка | Утверждающий пытается утвердить свою проверку | `negative-review.e2e-spec.ts` → «whoever reviewed rows sees approval blocked by four eyes and is refused; the approver is not» (`approve_block = four_eyes` в списке, 403 `details.reason = four_eyes`); `review.e2e-spec.ts` → «four eyes: whoever reviewed rows cannot approve; the approver can»; unit `market-rules.spec.ts`; `admin/e2e/review.e2e.ts` → «утверждающий утверждает переданный маркет (четыре глаза)» | Р-13 | ✅ авто + ручная |
| 20 | Админка | xlsx корзины с ошибками: ошибки по строкам, загрузка не применяется | `import-basket-versions.e2e-spec.ts` → «a file with errors is not applied; errors are visible per row and cell», «rejects .xlsb with a clear reason»; `import-skus.e2e-spec.ts` → «a file with errors is not applied; errors are reported per row and column»; `korzinka-prices.e2e-spec.ts` → «a wrong price in the region file rejects the whole file with cell addresses» | — | ✅ авто |
| 21 | Админка | SAP-синхронизация не прошла | — | — | ⏸ этап 2, не реализовано (SAP отложен, CMN-6.08) |
| 22 | Админка | Экспорт упал: статус «Ошибка» и «Повторить» | `negative-export-index.e2e-spec.ts` → «a failed export gets the error status and can be retried» (`failed` + текст ошибки → «Повторить» → `queued` → `completed`; повтор готовой — 409 `not_failed`); `exports.e2e-spec.ts` → «queues, builds in the background, downloads the template workbook and mails the author» | Р-14 | ✅ авто + ручная |
| 23 | Индекс | Найдена только часть корзины: PI по найденным, «найдено N из M», порога нет | `negative-export-index.e2e-spec.ts` → «only part of the basket found: PI over found SKUs with «found N of M», no threshold» (3 из 5, PI только по найденным); `pi.e2e-spec.ts` → «official PI of the approved wave uses the pi metric formula»; unit `pi-rows.spec.ts` | Р-15 | ✅ авто + ручная |

## Ручные проверки

Стенд: dev-стек (`docker/docker-compose.dev.yml`), сид `bun run db:seed`, бот в тестовом Telegram, Mini App на телефоне (Android и iOS). Тексты проверять на RU, UZ и EN.

- **Р-1. Номер вручную.** Открыть ссылку-приглашение → вместо кнопки «Поделиться номером» напечатать номер текстом. Ожидается: просьба нажать кнопку Telegram, входа нет. Отправить чужой контакт (из адресной книги) — тот же ответ, в журнале доступа оператора ничего не появилось.
- **Р-2. Ссылка устарела / использована.** В «Операторах» создать оператора, в параметрах временно поставить `invitation_ttl_hours = 1`, подождать час (или взять ссылку старше срока) → открыть ссылку. Ожидается: «ссылка истекла (N ч)» и подсказка попросить новую у офиса. Открыть уже использованную ссылку с другого Telegram — «ссылка уже использована», вход не выполнен. Вернуть параметр.
- **Р-3. Доступ отключён.** Оператор взял маркет и внёс 2–3 цены → в админке «Отвязать». Ожидается: Mini App при следующем действии показывает «доступ закрыт» с контактом менеджера и не открывается снова; на дашборде маркет больше не «занят»; внесённые цены видны в «Проверке»; бот на `/start` отвечает «доступ отключён».
- **Р-4. Нет связи на телефоне.** Взять маркет, включить авиарежим, внести 3 цены. Ожидается: ввод не блокируется, наверху «Нет связи», в списке «Не отправлено: 3». Выключить авиарежим — счётчик пропадает, цены видны в админке с временем ввода на телефоне.
- **Р-5. Маркет занят.** Включить «свободный выбор маркетов». Оператор A берёт маркет и вносит цену; оператор B открывает тот же маркет. Ожидается экран «Маркет занят»: имя A (с инициалом фамилии), «собрано N из M» и время, когда маркет освободится без активности.
- **Р-6. Второй маркет.** Оператор с взятым маркетом пытается взять другой. Ожидается предложение сначала освободить текущий (с его названием и прогрессом); после подтверждения первый освобождён, второй взят.
- **Р-7. Пустая цена при «Есть».** В карточке SKU выбрать «Есть», стереть цену, уйти из поля. Ожидается ошибка ввода под полем, строка остаётся «Не отмечено», счётчик прогресса не растёт.
- **Р-8. Базар.** В маркете-базаре ввести диапазон 9 000 – 7 000. Ожидается ошибка «мин. больше макс.», средняя не показывается и не сохраняется; при 7 000 – 9 000 — средняя 8 000.
- **Р-9. Пустой поиск.** В списке SKU ввести «zzzz». Ожидается «Ничего не найдено» и «Сбросить поиск»; кнопка «Сканировать» на этом этапе показывает «Сканер штрихкодов появится на следующем этапе».
- **Р-10. Неверный пароль.** Пять раз ввести неверный пароль. Ожидается: после каждой попытки — сколько осталось; после пятой — «вход заблокирован на 15 минут», верный пароль тоже не пускает до конца блокировки.
- **Р-11. Нет доступа.** Войти отключённым сотрудником (верный пароль) и сотрудником без офисной роли. Ожидается экран «Нет доступа» с контактом суперадмина, без меню и данных.
- **Р-12. Два менеджера.** Два браузера, два менеджера одного региона открывают одну строку в «Проверке». Первый правит цену и принимает; второй, не обновляя, правит ту же строку. Ожидается: второй видит сообщение о конфликте и актуальную цену и статус первого, его правка не применена.
- **Р-13. Четыре глаза.** Суперадмин принимает или возвращает строку маркета, менеджер передаёт маркет на утверждение. У суперадмина кнопка «Утвердить» недоступна с подсказкой о четырёх глазах; утверждающий, который строки не трогал, утверждает.
- **Р-14. Экспорт упал.** Остановить хранилище файлов (или сделать каталог `STORAGE_DIR` недоступным на запись) и запустить выгрузку волны. Ожидается в «Экспорте» статус «Ошибка» и кнопка «Повторить»; вернуть хранилище, нажать «Повторить» — выгрузка собирается и скачивается.
- **Р-15. Часть корзины.** Утвердить волну, где у сети внесена только часть SKU. Ожидается в «Индексах»: PI по найденным и рядом «найдено N из M»; предупреждения о пороге покрытия нет.

## Что не входит в текущий этап

- Сканер штрихкодов (строка 15) и кнопка «Сканировать» в пустом поиске (часть строки 14) — этап 2.
- Предупреждение о неудачной SAP-синхронизации (строка 21) — этап 2, интеграция с SAP отложена.
