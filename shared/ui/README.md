# @pm/ui

UI-кит «Мониторинг цен · Korzinka»: компоненты shadcn/ui (Radix, vaul, sonner, react-day-picker),
стилизованные **только токенами** `@pm/design-system`, и **адаптивные обёртки**: на десктопе Dialog / DropdownMenu /
Select / Popover, на мобильном — шторка снизу. Общий для `admin/` и `web-app/`.

## Подключение

```bash
# в admin/ или web-app/
bun add @pm/ui@workspace:* @pm/design-system@workspace:*
bun add -d tailwindcss @tailwindcss/vite
```

Главный CSS приложения (порядок важен):

```css
@import "tailwindcss";
@import "@pm/design-system/theme.css";
@import "@pm/ui/styles.css"; /* tw-animate-css + @source "./" — Tailwind сканирует классы кита */
```

Корень приложения (`src/app/providers.tsx`):

```tsx
import { UiProvider } from "@pm/ui";

// Админка: режим по ширине окна (брейкпоинт md = 768px).
<UiProvider>{children}</UiProvider>

// Telegram Mini App: всегда шторки, даже в Telegram Desktop.
<UiProvider mode="mobile">{children}</UiProvider>

// Подписи списков выбора с поиском («Поиск», «Ничего не найдено», «Готово»…) — из `select.*` в @pm/i18n.
<UiProvider selectLabels={useSelectLabels()}>{children}</UiProvider>
```

`UiProvider` = `ResponsiveModeProvider` + `TooltipProvider` + `Toaster` (+ подписи `selectLabels`). Пакет поставляется исходниками TS
(`exports` → `src/index.ts`), собирает его Vite приложения; отдельной сборки нет. Импорт только из корня: `import { Button } from "@pm/ui"`.

## Правила кита

- **Никаких текстов внутри.** Все подписи, включая `aria-label` крестиков (`closeLabel`), — через props из i18n приложения.
- **Только токены.** Ни hex, ни px в классах: `bg-surface-2`, `min-h-control-lg`, `rounded-field`, `text-body`. Новый размер — в `tokens.kit.json`.
- **Плоско.** Тени сброшены темой; всплывающие слои отделены обводкой `border`.
- **Зоны нажатия ≥44px**, в шторках ≥52px. Маленькие (32px) иконки-кнопки — только в строках таблиц на десктопе.
- **Красный — редкость:** `brand-red` только у иконки удаления и критических ошибок; красных кнопок нет.
- Один компонент — один файл, ≤250 строк; внутри пакета только относительные импорты (алиас `@/` у потребителя указывал бы на его `src`).

## Компоненты

| Группа | Компоненты |
| --- | --- |
| Кнопки | `Button` (variant: `primary` чёрная pill · `secondary` · `ghost` · `link` · `destructive` (только иконка); shape: `pill`/`rect`; size: `sm` 36 · `md` 44 · `lg` 52 · `icon` · `icon-sm`; `block`; `loading`; `asChild`), `IconButton` (подпись обязательна), `Spinner` |
| Поля | `Input` (`size="price"` — 28px, табличные цифры), `Textarea` (растёт по содержимому), `Label`, `Field` (подпись внутри поля + `hint` + `error` + `suffix` «сум»; связывает id/aria сам) |
| Выбор | `Checkbox`, `RadioGroup`/`RadioGroupItem`, `ChoiceGroup` (радио-строки ≥52px), `ChoiceList` + `ChoiceCheckbox`, `Switch`, `Select*` (Radix), `Segment` (ToggleGroup: `inline`/`block`/`grid` 2×2, счётчики), `Tabs*`, `LangSwitch`, `Calendar` (локали `ru`/`uz`/`en`, неделя с понедельника) |
| Статусы и данные | `StatusTag` (`status`: маркет `not-started` · `in-progress` · `collected` · `rework` · `approved`; SKU `unchecked` · `checked` · `warning` · `error` · `promo` · `variant` · `office-edit`; иконки по умолчанию), `CountBadge`, `ProgressBar`, `TimerRing`, `Avatar` (инициалы из `name`, фото, `inactive`), `Card*`, `GroupList`/`GroupListItem`/`GroupListTitle`, `Collapsible*` (сворачиваемый блок), `Table*` + `TableCard` (база для DataTable: `numeric`, `selected`, `inactive`), `Skeleton`, `Separator`, `ScrollArea`, `Logo` |
| Обратная связь | `Banner` (`warning` · `info` · `offline` · `error`), `EmptyState` (`tone`), `Toaster` + `toast` (sonner), `Tooltip*` |
| Слои (база) | `Dialog*`, `AlertDialog*`, `Drawer*` (vaul), `Popover*`, `DropdownMenu*`, `Command*` (cmdk: поиск + список) — экраны используют обёртки ниже |
| Адаптивные обёртки | `ResponsiveDialog`, `ResponsiveMenu`, `ResponsiveSelect` (с поиском — `searchable`), `ResponsiveMultiSelect`, `ResponsiveDatePicker`, `ConfirmSheet` |
| Хуки | `useIsMobile`, `useMediaQuery`, `useResponsiveMode`, `ResponsiveModeProvider`, `useControllableState` |
| Утилиты | `cn` (tailwind-merge знает токены), `getInitials`, `formatDate`, `APP_LOCALES`, `INTL_LOCALE_TAG`, `matchesSearch`/`normalizeSearchText` (поиск без регистра, диакритики и ʼ), `SELECT_SEARCH_THRESHOLD` |

## Адаптивные обёртки

Экран описывает **что** показать, обёртка решает **как**: `md` и шире — Dialog/DropdownMenu/Select/Popover,
уже — шторка снизу (vaul): ручка, свайп вниз, отступ `safe-area-inset-bottom`, пункты ≥52px, фокус-ловушка, Esc, aria.
API одинаковый в обоих режимах; `open` хранится в обёртке, поэтому поворот экрана не закрывает окно.
Режим берётся из `useIsMobile()` (брейкпоинт из токенов, SSR-безопасно) или из `UiProvider mode`.

### ResponsiveDialog

```tsx
const [open, setOpen] = useState(false);

<ResponsiveDialog
  open={open}
  onOpenChange={setOpen}
  trigger={<Button variant="link">{t("review.returnForRework")}</Button>}
  title={t("review.returnTitle")}
  description={t("review.returnHint")}   // необязательно
  closeLabel={t("common.close")}
  footer={<Button block onClick={submit}>{t("review.sendToOperator")}</Button>}
  size="md"                              // lg — 640px для форм справочников
  dismissible={!isDirty}                 // false — нельзя закрыть свайпом/фоном/Esc
>
  <ChoiceGroup aria-label={t("review.reason")} options={reasons} value={reason} onValueChange={setReason} />
  <Field label={t("common.comment")}><Textarea /></Field>
</ResponsiveDialog>
```

Кнопки в `footer`: главная первой. На десктопе ряд справа (главная крайняя правая), на мобильном — столбиком на всю ширину, 52px.

### ResponsiveMenu

```tsx
<ResponsiveMenu
  title={t("common.actions")}
  trigger={<IconButton icon={appIcons.more} label={t("common.more")} />}
  items={[
    { id: "edit", label: t("common.edit"), icon: appIcons.edit, onSelect: openEdit },
    { id: "export", label: t("common.exportXlsx"), icon: appIcons.export, onSelect: exportRow },
    { type: "separator", id: "sep" },
    { id: "delete", label: t("common.delete"), icon: appIcons.delete, destructive: true, onSelect: askDelete },
  ]}
/>
```

`onSelect` вызывается после закрытия меню — из него можно открыть `ConfirmSheet`.

### ResponsiveSelect

```tsx
<Label htmlFor="store">{t("common.store")}</Label>
<ResponsiveSelect<StoreId>
  id="store"
  title={t("filters.pickStore")}        // заголовок шторки и подпись для скринридера
  placeholder={t("filters.allStores")}
  options={stores.map((s) => ({ value: s.id, label: s.name, meta: s.city }))}
  value={storeId}
  onValueChange={setStoreId}            // типизировано: StoreId, без `as`
  invalid={Boolean(errors.storeId)}
/>
```

**Поиск.** Если пунктов больше `SELECT_SEARCH_THRESHOLD` (8) или передан `searchable`, вместо Radix Select
открывается список с поиском (cmdk): десктоп — поповер у поля, поиск в фокусе, ↑/↓, Home/End, Enter выбирает и
закрывает, Esc — закрыть; телефон — шторка на 90% высоты, поиск закреплён сверху, строки 52px. `searchable={false}` —
никогда. Справочники, которые растут (регионы, города, сети, маркеты, корзины, категории, люди), передают `searchable`
явно; короткие перечисления (роль, статус, язык) остаются простым списком.

Поиск — без регистра, диакритики узбекской латиницы и апострофов (`fargona` найдёт «Fargʼona», `toskent` — «Toşkent»),
по подписи, строке `meta` и `keywords`. Для справочников с названиями на трёх языках передавайте их в `keywords`,
чтобы регион находился на любом языке интерфейса:

```tsx
options={regions.map((r) => ({ value: r.id, label: regionName(r, locale), keywords: [r.name_ru, r.name_uz, r.name_en] }))}
```

Если `label` — не строка, задайте `textValue` (текст для поиска и чипов).

### ResponsiveMultiSelect

```tsx
<ResponsiveMultiSelect<RegionId>
  title={t("staff.regions_label")}       // заголовок шторки и подпись поля для скринридера
  placeholder={t("staff.regions_placeholder")}
  options={regionOptions}               // SelectOption: label, meta, keywords, disabled
  value={regionIds}                     // readonly V[]
  onValueChange={setRegionIds}          // V[], сразу при каждом отмеченном пункте
  invalid={Boolean(errors.region_ids)}
  maxChips={2}                          // чипов в поле до «+N»; по умолчанию 2 (на телефоне 1)
  bulkActions                           // «Выбрано: N» и «Выбрать все / Снять все» по найденным; по умолчанию да
/>
```

Поле — чипы выбранных с крестиком («Убрать „…“») и «+N», имя поля для скринридера — подпись и весь выбор.
Десктоп — поповер: поиск, «Выбрать все / Снять все», список с галочками (`role="option"` + `aria-checked`),
выбор применяется сразу, Esc или клик мимо закрывают. Телефон — шторка на 90% высоты: поиск сверху, строки 52px,
внизу «Готово». Особые варианты вроде «Все регионы» (доступ и к будущим) — отдельным переключателем над полем,
а не пунктом списка.

### ResponsiveDatePicker

```tsx
<ResponsiveDatePicker
  locale={locale}                       // AppLocale: "ru" | "uz" | "en" из i18n приложения
  title={t("waves.date")}
  placeholder={t("waves.pickDate")}
  value={date}
  onChange={setDate}
  disabledDays={{ after: new Date() }}
/>

<ResponsiveDatePicker
  mode="range"
  locale={locale}
  title={t("export.period")}
  placeholder={t("export.pickPeriod")}
  value={range}                         // DateRange | undefined
  onChange={setRange}
  formatDate={(d, l) => formatDate(d, l, { day: "numeric", month: "short" })}
/>
```

Десктоп — поповер у поля (для периода два месяца), мобильный — шторка с одним месяцем. Закрывается сам, когда выбран день / оба конца периода.

### ConfirmSheet

```tsx
<ConfirmSheet
  open={confirmOpen}
  onOpenChange={setConfirmOpen}
  variant="destructive"                 // иконка удаления brand-red у заголовка; кнопка остаётся чёрной
  title={t("store.releaseTitle")}
  description={t("store.releaseText")}
  confirmLabel={t("store.release")}
  cancelLabel={t("store.continue")}
  onConfirm={async () => {
    await releaseStore.mutateAsync(storeId); // пока Promise — спиннер на кнопке; ошибка → окно остаётся открытым
  }}
>
  <GroupList>{/* сводка «Собрано 38 из 100» */}</GroupList>
</ConfirmSheet>
```

Десктоп — `AlertDialog` (role="alertdialog", без крестика, Esc = отмена), мобильный — шторка: главная кнопка сверху, «Отмена» под ней.

### Свой случай

Если нужен нестандартный слой, повторите паттерн обёрток: `const isMobile = useIsMobile()` →
`Drawer` + `DrawerContent/DrawerHeader/DrawerBody/DrawerFooter` либо `Dialog`/`Popover`. Не выбирайте режим по `window.innerWidth` в экранах.

## Иконки (CMN-0.09)

`lucide-react` через обёртку `Icon`: 20px, штрих 1.75, `currentColor`, без подписи — `aria-hidden`.

```tsx
import { Icon, appIcons } from "@pm/ui";

<Icon icon={appIcons.search} />                          // 20px, цвет текста
<Icon icon={appIcons.warning} size="sm" tone="secondary" /> // xs 14 · sm 16 · md 20 · lg 28
<Icon icon={appIcons.offline} label={t("net.offline")} />   // смысловая иконка с подписью
<IconButton icon={appIcons.delete} label={t("common.delete")} variant="destructive" />
```

Экраны берут иконки из `appIcons` (семантические имена), а не из `lucide-react` напрямую — замена набора на фирменный пройдёт в одном файле `src/icons/app-icons.ts`.

| Смысл | `appIcons.` | lucide |
| --- | --- | --- |
| Назад | `back` | ArrowLeft |
| Закрыть | `close` | X |
| Меню | `menu` | Menu |
| Ещё (действия) | `more` | EllipsisVertical |
| Шевроны | `chevronLeft/Right/Down/Up` | Chevron* |
| Главная / Дашборд | `home` / `dashboard` | House / LayoutDashboard |
| Поиск / Ничего не найдено | `search` / `searchEmpty` | Search / SearchX |
| Скан штрихкода | `scan` | ScanBarcode |
| Штрихкод | `barcode` | Barcode |
| Фильтр | `filter` / `filterFunnel` | ListFilter / Funnel |
| Сортировка | `sort` / `sortAsc` / `sortDesc` | ArrowUpDown / ArrowUp / ArrowDown |
| Фото / Добавить фото | `photo` / `photoAdd` | Image / ImagePlus |
| Камера | `camera` | Camera |
| Маркет / Корзина | `store` / `basket` | Store / ShoppingBasket |
| Промо | `promo` | Tag |
| Добавить / Убрать | `add` / `remove` | Plus / Minus |
| Изменить | `edit` | Pencil |
| Удалить (`tone="danger"` / `variant="destructive"`) | `delete` | Trash |
| Копировать / Обновить / Отменить | `copy` / `refresh` / `undo` | Copy / RefreshCw / Undo2 |
| Отправить | `send` | Send |
| Экспорт в Excel | `export` | FileSpreadsheet |
| Скачать / Загрузить | `download` / `upload` | Download / Upload |
| Показать / Скрыть | `show` / `hide` | Eye / EyeOff |
| Галочка / Успех | `check` / `success` | Check / CircleCheck |
| Предупреждение | `warning` | TriangleExclamationPoint |
| Ошибка | `error` | CircleExclamationPoint |
| Информация | `info` | Info |
| Нет связи / Ждёт отправки | `offline` / `syncPending` | WifiOff / CloudOff |
| Таймер / Время / Дата | `timer` / `time` / `date` | Timer / Clock / CalendarDays |
| Блокировка | `lock` | Lock |
| Пусто | `empty` | Inbox |
| Загрузка | `loading` | LoaderCircle |
| Уведомления / Комментарий | `notification` / `comment` | Bell / MessageSquare |
| E-mail / Телефон | `mail` / `phone` | Mail / Phone |
| Язык | `language` | Languages |
| Выход | `logout` | LogOut |
| Настройки | `settings` | Settings |
| Пользователь / Операторы | `user` / `users` | User / Users |

В lucide-react 1.x иконки «alert» переименованы (`TriangleAlert` → `TriangleExclamationPoint`, `Trash2` → `Trash`) — используйте `appIcons`, и переименования не коснутся экранов.

## Витрина

```bash
cd shared/ui
bun run dev        # http://localhost:5173 — переключатель 390 / Desktop, языки Ru Uz En
bun run build      # typecheck + сборка витрины в playground/dist
bun run typecheck
bun run lint
```

Витрина рисует кит внутри iframe нужной ширины, поэтому медиазапросы и `useIsMobile` ведут себя как на телефоне.
Открыть без рамки: `http://localhost:5173/?frame`.

## Как добавить компонент shadcn

1. Взять исходник: `bunx shadcn@latest view <name>` (или с ui.shadcn.com).
2. Положить в `src/components/<name>.tsx`, заменить `@/lib/utils` на `../lib/cn`, `@/components/...` — на относительные пути.
3. Заменить классы shadcn (`bg-background`, `text-muted-foreground`, `rounded-md`, `shadow-*`, `text-sm`) на токены
   (`bg-surface-1`, `text-text-secondary`, `rounded-field`, без тени, `text-body`). Тексты — в props.
4. Если на мобильном это всплывающий слой — сделать адаптивную обёртку в `src/responsive/`.
5. Экспортировать из `src/index.ts`, показать в витрине, прогнать `bun run build && bun run lint`.
