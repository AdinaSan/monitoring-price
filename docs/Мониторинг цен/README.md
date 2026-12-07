Интерфейсы системы ценового мониторинга конкурентов для сети «Корзинка»: Telegram Mini App для полевых операторов (390×844) и веб-админка отдела мониторинга (1440×900). Это действующая дизайн-система компании, применённая к проекту: повторяем компоненты, сетку, отступы и паттерны нашей админки, новые элементы собираем из существующих. Три языка интерфейса — русский, узбекский (латиница), английский.

## Принципы

1. **Монохромная основа, цвет — только смысл.** Белые и светло-серые поверхности, чёрный текст и чёрные главные кнопки. Цветом обозначаются статусы, теги и серии графиков — и всегда дублируются словом или иконкой.
2. **Красный — редкость.** `brand-red` только для логотипа, иконки удаления и критических ошибок. Никогда для кнопок и больших площадей.
3. **Плоско.** Без теней и градиентов. Карточки отделяются фоном (`surface-1` на `bg-page`) или тонкой обводкой `border`.
4. **Одной рукой, при плохой связи.** Зоны нажатия от `tap-min` (44px), главная кнопка внизу экрана, цифровая клавиатура для цен, автосохранение и офлайн-баннер.
5. **Ничего не обрезается.** Кнопки, табы, теги и заголовки колонок переносятся; место закладываем под самый длинный язык (обычно узбекский).

## Цвет

- **Основа:** `ink` (#000) — текст, главные кнопки, активное; `on-ink` — белый на нём. `text-secondary` (#5E5F61) — второстепенный текст вместо тонкого начертания; `text-tertiary` (#C5C6C8) — плейсхолдеры и неактивное.
- **Поверхности:** `bg-page` (#F3F3F3) — фон страниц админки и чатов; `surface-1` — карточки и фон Mini App; `surface-2` (#F0F1F2) — группы, поля, сегменты, левая панель; `surface-3` (#E2E3E5) — наведение, счётчики, аватары. Обводка — `border` (#E3E3E3), линия под шапкой таблицы — `border-strong`.
- **Тональные палитры** (тона 10–99): Positive, Negative, Neutral, Neutral-variant, Complaint, Suggestion, Other, Gratitude, Question. Значения сняты с приложенной палитры; базы из ТЗ (#46874F, #C45230, #667884) расходятся с ней на 1–3 единицы — взяты значения палитры.
- **Правило тегов:** фон тон 90–95 + текст тон 30–40 той же палитры. Исключение — жёлтая Question: её тон 30 оранжевый и нечитаем, текст — тон 10. Жёлтый и салатовый текст на белом запрещён.
- **Статусы маркета/корзины в волне:** Не начато — `status-not-started-*`; В работе — `status-in-progress-*` (жёлтый); Собрано — `status-collected-*` (голубой); На доработке — `status-rework-*` (терракотовый); Утверждено — `status-approved-*` (зелёный).
- **Статусы строки SKU:** Не проверено `sku-unchecked-*`; Проверено `sku-checked-*`; Внимание `sku-warning-*` + иконка; Ошибка ввода `sku-error-*` (красная шкала) + иконка; Промо `sku-promo-*` (лавандовый); Нет в наличии, Аналог, Другая упаковка — `sku-variant-*`; «изменено офисом» — `tag-office-edit-*`.
- **Δ%:** рост — `delta-up`, снижение — `delta-down`, всегда со знаком «+»/«−».
- **Графики:** `chart-1` (Positive 40), `chart-2` (Positive 70), `chart-3` (Neutral-variant 70); столбцы со скруглёнными верхушками.
- Все пары тегов дают от 5.7:1, `text-secondary` — от 5.0:1 на всех поверхностях. Фокус — сплошная обводка 2px `focus-ring` с отступом 2px.

## Типографика

- Только фирменный **Korzinka**: Regular 400, Italic, Bold 700. Light и Black в системе не подключены и не используются. Файлов Medium и SemiBold нет: роль SemiBold выполняет Bold, роль Medium (название SKU) — Regular в `ink` с серой мета-строкой под ним. Пришлите Medium — заменим в стиле `item`.
- Запасной гротеск с кириллицей — Golos Text, затем Helvetica/Arial: подставляется только если файлы не загрузились (стек `--font-sans`).
- Шрифт содержит узбекские oʻ, gʻ (U+02BB) и ʼ (U+02BC) — используйте именно эти символы, не апостроф и не обратную кавычку. Греческой Δ в шрифте нет: в «Δ%» она подставится системным шрифтом.
- Цифры (цены, количества) — Regular, табличные: класс `kz-num` или `font-variant-numeric: tabular-nums` (в шрифте есть `tnum`).
- Админка: `page-title` 64/700 («Дашборд», «Операторы»), `profile-title` 48, `section-title` 24 («Информация», «Комментарии», «В работе»), `kpi` 28 Regular.
- Mini App: `app-title` 22/700, `price-input` 28 Regular, `item` 16.
- Общие: `body` 14, `body-strong`, `button` 15/700, `label` 12, `th` 12/700, `tag` 12/700, `caption` 11.

## Пространство и форма

- Сетка 4px: `space-1`…`space-12`. Mini App: поля экрана `space-4`, зазоры `space-2`–`space-3`. Админка: поля страницы `space-12`, отступ виджета `space-6`, зазор между виджетами `space-6`.
- Радиусы: теги и миниатюры `radius-tag` 6px; поля и прямоугольные кнопки `radius-field` 10px; карточки, группы, пузыри `radius-card` 12px; модальные окна и шторки `radius-modal` 16px; главные кнопки, аватары, счётчики — `radius-pill`.

## Компоненты

Готовые CSS-классы `kz-*` в `components/bundle.css` (без JS), корень оборачивается в `.kz`. Button, LangSwitch, Header, Sidebar, Segment, TextField, Choice, StatusTag, ProgressBar, TimerRing, Avatar, GroupList, SkuRow, DataTable, ChartCard, Modal, Banner, Bubble и образец экрана ScreenSkuList. В каждом превью работает переключатель «Ru Uz En».

## Раскладки

- **Mini App** (390×844): шапка — маркет (`app-title`), корзина и волна серым, `TimerRing` блокировки, `LangSwitch`; тело — группы на `surface-1`; низ — панель с главной pill-кнопкой на всю ширину или парой «второстепенная + главная».
- **Админка** (1440×900): `Header` → крупный `page-title` слева, справа ссылка + чёрная кнопка → контент на `bg-page`. Экран «Проверка» — три колонки: `Sidebar` 280px, таблица, правая панель ~360px с `Segment` «SKU | Маркет».
- **Чат бота** — нативный Telegram: система применяется только к Mini App; в чате проектируются только тексты и inline-кнопки.

## Иконки

Линейные 20×20, штрих 1.75px, скруглённые концы, `currentColor` (`ink`, в шапке — `text-secondary`, удаление — `brand-red`). Набор иконок в материалах не передан: превью используют упрощённые встроенные SVG по образцу Material Symbols Outlined — замените исходными.

## Логотип

Файл логотипа к сообщениям не прикрепился — в превью стоит временная подпись «Korzinka» цветом `brand-red`. Знак не рисуем и не реконструируем; добавьте SVG/PNG в группу ассетов «Logos».

## Локализация

- Переводится только интерфейс. Названия товаров, SAP-коды, сети и маркеты, комментарии людей — как есть.
- Цена: `12 900 сум` · `12 900 soʻm` · `12,900 UZS`. Дата: `26 окт` · `26-okt` · `Oct 26`. Счёт: «38 из 100» · «100 tadan 38 tasi» · «38 of 100». Между числом и валютой — неразрывный пробел.
- Язык по умолчанию — язык Telegram; в боте выбор при первом запуске и командой /language; в Mini App и админке — `LangSwitch`.

## Строки интерфейса

Ключи используются атрибутом `data-t` в превью. Полный свод для разработчиков:

| Ключ | RU | UZ | EN |
|---|---|---|---|
| `monitoring` | Мониторинг цен | Narxlar monitoringi | Price monitoring |
| `store` | Маркет | Doʻkon | Store |
| `basket` | Корзина | Savat | Basket |
| `wave` | Волна | Davr | Wave |
| `available` | Свободен | Boʻsh | Available |
| `busy` | Занят | Band | Busy |
| `yours` | Ваш | Sizniki | Yours |
| `open_list` | Открыть список | Roʻyxatni ochish | Open list |
| `release` | Освободить маркет | Doʻkonni boʻshatish | Release store |
| `checked` | Проверено | Tekshirildi | Checked |
| `unchecked` | Не проверено | Tekshirilmagan | Not checked |
| `attention` | Внимание | Diqqat | Attention |
| `search` | Поиск | Qidiruv | Search |
| `scan` | Сканировать | Skanerlash | Scan |
| `shelf` | Цена на полке | Javondagi narx | Shelf price |
| `regular` | Регулярная цена | Odatiy narx | Regular price |
| `promo` | Промо | Aksiya | Promo |
| `availability` | Наличие | Mavjudligi | Availability |
| `instock` | Есть | Bor | In stock |
| `oos` | Нет в наличии | Mavjud emas | Out of stock |
| `analog` | Аналог | Analog | Substitute |
| `pack` | Другая упаковка | Boshqa qadoq | Different pack |
| `comment` | Комментарий | Izoh | Comment |
| `photo` | Фото | Rasm | Photo |
| `next` | Следующий SKU | Keyingi SKU | Next SKU |
| `autosaved` | Сохранено автоматически | Avtomatik saqlandi | Saved automatically |
| `finish` | Завершить | Yakunlash | Finish |
| `not_started` | Не начато | Boshlanmagan | Not started |
| `in_progress` | В работе | Jarayonda | In progress |
| `collected` | Собрано | Yigʻildi | Collected |
| `rework` | На доработке | Qayta ishlashda | Needs rework |
| `approved` | Утверждено | Tasdiqlandi | Approved |
| `accept` | Принять | Qabul qilish | Accept |
| `return` | Вернуть | Qaytarish | Return |
| `approve` | Утвердить | Tasdiqlash | Approve |
| `warnings` | Предупреждения | Ogohlantirishlar | Warnings |
| `refs` | Справочники | Maʼlumotnomalar | Reference data |
| `operators` | Операторы | Operatorlar | Operators |
| `indexes` | Индексы | Indekslar | Price index |
| `export_xlsx` | Экспорт в Excel | Excelga eksport | Export to Excel |
| `all` | Все | Barchasi | All |
| `error` | Ошибка ввода | Kiritishda xato | Input error |
| `dashboard` | Дашборд | Boshqaruv paneli | Dashboard |
| `review` | Проверка | Tekshiruv | Review |
| `photos` | Фото | Rasmlar | Photos |
| `export` | Экспорт | Eksport | Export |
| `stage3` | этап 3 | 3-bosqich | stage 3 |
| `add_widget` | Добавить виджет | Vidjet qoʻshish | Add widget |
| `return_rework` | Вернуть на доработку | Qayta ishlashga qaytarish | Return for rework |
| `send_operator` | Отправить оператору | Operatorga yuborish | Send to operator |
| `reason_photo` | Переснять фото | Rasmni qayta olish | Retake photo |
| `reason_price` | Уточнить цену | Narxni aniqlashtirish | Clarify price |
| `reason_analog` | Уточнить аналог | Analogni aniqlashtirish | Clarify substitute |
| `reason_other` | Другое | Boshqa | Other |
| `of` | из | dan | of |
| `sku_list` | Список SKU | SKU roʻyxati | SKU list |
| `offline` | Нет связи, изменения сохранятся на телефоне | Aloqa yoʻq, oʻzgarishlar telefonda saqlanadi | No connection, changes will be saved on your phone |
| `warn_price` | Цена отличается от прошлой больше чем на 30%. Проверьте лишний ноль и добавьте фото ценника. | Narx oldingisidan 30% dan koʻproq farq qiladi. Ortiqcha nolni tekshiring va narx yorligʻi rasmini qoʻshing. | The price differs from the last one by more than 30%. Check for an extra zero and add a photo of the price tag. |
| `add_photo` | Добавить фото | Rasm qoʻshish | Add photo |
| `by_days` | Дни | Kunlar | Days |
| `status` | Статус | Holat | Status |
| `collect_by_day` | Сбор по дням волны | Davr kunlari boʻyicha yigʻish | Collection by wave day |
| `today` | Сегодня | Bugun | Today |
| `edited_office` | изменено офисом | ofis tomonidan oʻzgartirildi | edited by office |
| `last_price` | Прошлая | Oldingi | Last |
| `name` | Наименование | Nomi | Name |
| `operator` | Оператор | Operator | Operator |
| `all_stores` | Все маркеты | Barcha doʻkonlar | All stores |
| `on_review` | На проверке | Tekshiruvda | In review |
| `inwork` | В работе | Jarayonda | In progress |
| `login` | Логин | Login | Login |
| `brand` | Бренд | Brend | Brand |
| `volume` | Объём/вес | Hajm/ogʻirlik | Volume/weight |
| `description` | Описание | Tavsif | Description |
| `only_warn` | Только предупреждения | Faqat ogohlantirishlar | Warnings only |
| `sku_tab` | SKU | SKU | SKU |
| `store_tab` | Маркет | Doʻkon | Store |
| `analyst_msg` | Цена на фото 12 900, в строке 129 000. Уточните, пожалуйста. | Rasmdagi narx 12 900, qatorda 129 000. Iltimos, aniqlashtiring. | The photo shows 12 900, the row says 129 000. Please clarify. |
| `released_in` | Освободится через 40 мин | 40 daqiqadan keyin boʻshaydi | Free in 40 min |
| `edit` | Редактировать | Tahrirlash | Edit |
| `delete` | Удалить | Oʻchirish | Delete |
| `cities` | Ташкент | Toshkent | Tashkent |
| `unchecked_left` | Остались непроверенные строки: 4. Завершить всё равно? | Tekshirilmagan qatorlar qoldi: 4 ta. Baribir yakunlaysizmi? | 4 rows are not checked yet. Finish anyway? |
| `finish_q` | Завершить сбор? | Yigʻishni yakunlaysizmi? | Finish collection? |
| `back_to_list` | Вернуться к списку | Roʻyxatga qaytish | Back to list |
| `mech` | Механика промо | Aksiya mexanikasi | Promo mechanics |
| `m_disc` | Скидка % | Chegirma % | Discount % |
| `m_11` | 1+1 | 1+1 | 1+1 |
| `m_card` | Цена по карте | Karta boʻyicha narx | Card price |
