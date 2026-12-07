# Как описывать эндпоинты и DTO

Swagger — контракт для фронтендов: по `/api/docs/openapi.json` генерируются типы и клиент
админки и Mini App. Если чего-то нет в документе, фронтенд об этом не узнает.
Эталон полноты — `src/modules/health/health.controller.ts`.

## Чек-лист эндпоинта

- [ ] `@ApiTags(ApiTag.…)` на контроллере (новый тег — в `src/common/swagger/api-tags.ts` и в нужную группу `API_TAG_GROUPS`).
- [ ] `@ApiOperation({ summary, description })`:
  - `summary` — действие в 3–6 слов («Сохранить строку»);
  - `description` — что делает, **кто вызывает** (роль), **бизнес-правила**, **побочные эффекты** (события SSE, уведомления, аудит), что возвращается при повторе.
- [ ] Авторизация: контроллер админки — `@AdminController(path, ApiTag.Admin…)` (сессия, CSRF, документация 401/403/500); права — `@RequirePermissions(Permission.X)`. Mini App и бот — `@ApiMiniAppAuth()` / `@ApiServiceAuth()`.
- [ ] Вход: схема zod в декораторе параметра — `@Body({ schema })`, `@Query({ schema })`, `@Param('id', { schema })`.
- [ ] Успешный ответ: `@ApiOkResponse / @ApiCreatedResponse({ description, standardSchema, example })`; `204` — `@ApiNoContentResponse`.
- [ ] Ошибки: `@ApiStandardErrors(...специфичные коды)` — 422 и 500 добавляются сами; доменные коды (409, 404, 410) перечисляйте явно.
- [ ] Небезопасная операция с офлайн-повтором — `@ApiIdempotencyKey()`.
- [ ] Списки — пагинация (`PaginationQuerySchema`, `paginatedResponseSchema`), фильтры описаны в query-схеме.

## DTO: одна zod-схема = тип + валидация + Swagger

Валидация — встроенная в NestJS 12 поддержка Standard Schema (`StandardSchemaValidationPipe`,
подключён глобально в `AppModule`). Схема из декоратора параметра валидирует вход, а
`@nestjs/swagger` строит по ней OpenAPI. Тип — `z.infer`. Классы и class-validator не нужны.

Правила для **каждого поля**:

| Что | Как |
| --- | --- |
| Описание | `.meta({ description })` — смысл поля, а не повтор имени |
| Пример | `.meta({ example })` — реалистичное значение |
| Единицы | в description: «цена за упаковку, сум (целое)», «вес, г» |
| Ограничения | средствами zod: `.min()`, `.max()`, `.int()`, `.positive()`, `z.uuid()`, `z.iso.datetime({ offset: true })` |
| Перечисления | `z.enum(MyEnum)` — TS-enum, значения попадут в `enum` схемы; смысл значений — в description |
| Необязательное | `.optional()` — поле можно не передавать |
| null | `.nullable()` — только если `null` несёт смысл («сброс значения»); упомяните это в description |
| Имена | `snake_case`, как в ответах и в ТЗ |

Схемы тела запроса и ответа получают имя компонента: `.meta({ id: 'RowUpdateRequest', description })`.
У **query-схем `id` не задаём** — иначе Swagger покажет один объект вместо отдельных параметров.

```ts
// src/modules/rows/dto/update-row.dto.ts
export const UpdateRowRequestSchema = z
  .object({
    availability: z.enum(RowAvailability).meta({
      description: 'Наличие на полке: `in` — есть, `oos` — нет, `analog` — найден аналог.',
      example: RowAvailability.In,
    }),
    shelf_price: z.int().positive().nullable().meta({
      description: 'Цена на ценнике за упаковку, сум. `null` — цена не указана (для `oos`).',
      example: 12500,
    }),
    comment: z.string().max(ROW_COMMENT_MAX_LENGTH).optional().meta({
      description: `Комментарий оператора, до ${ROW_COMMENT_MAX_LENGTH} символов.`,
      example: 'Ценник выцвел',
    }),
  })
  .meta({ id: 'RowUpdateRequest', description: 'Данные строки, введённые оператором.' });

export type UpdateRowRequest = z.infer<typeof UpdateRowRequestSchema>;
```

Ответы описываются так же (`RowResponseSchema`). Закупочная цена и оборот **никогда** не входят
в схемы ответов Mini App — заводите отдельные схемы для `/app` и `/admin`, а не одну общую.

## Контроллер

```ts
@ApiTags(ApiTag.AppRows)
@ApiMiniAppAuth()
@Controller('app/rows')
export class AppRowsController {
  constructor(private readonly rows: RowsService) {}

  @Patch(':id')
  @ApiOperation({
    summary: 'Сохранить строку',
    description: [
      'Сохраняет наличие, цены, аналог, промо и комментарий по SKU в задании оператора.',
      '',
      '- Кто вызывает: оператор, взявший маркет (иначе 403 `FORBIDDEN`).',
      '- Строка в статусе «Проверено» не редактируется — 409 `ROW_VERSION_CONFLICT`.',
      '- Побочные эффекты: событие `row.updated` в SSE, запись в журнал строки.',
      '- Повтор с тем же Idempotency-Key возвращает сохранённый результат.',
    ].join('\n'),
  })
  @ApiIdempotencyKey()
  @ApiOkResponse({ description: 'Строка сохранена.', standardSchema: RowResponseSchema })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.ROW_VERSION_CONFLICT)
  update(
    @Param('id', { schema: z.uuid() }) id: string,
    @Body({ schema: UpdateRowRequestSchema }) body: UpdateRowRequest,
  ): Promise<RowResponse> {
    return this.rows.update(id, body);
  }
}
```

Контроллер не содержит бизнес-логики: принимает провалидированный вход, вызывает сервис, возвращает DTO.

## Админка: сессия, права, регионы, аудит

Всё подключено глобально (AppModule), модулю остаётся объявить намерения:

```ts
@AdminController('baskets', ApiTag.AdminBaskets)        // /api/v1/admin/baskets, cookie-сессия обязательна
@RequirePermissions(Permission.SettingsManage)          // для всех методов контроллера
export class BasketsController {
  constructor(private readonly baskets: BasketsService) {}

  @Patch(':id')
  @ApiOperation({ summary: 'Изменить корзину', description: '… Кто вызывает: суперадмин (`settings.manage`) …' })
  update(
    @Param('id', { schema: BasketIdSchema }) id: string,
    @Body({ schema: UpdateBasketSchema }) body: UpdateBasket,
    @CurrentAdmin() admin: AdminPrincipal,               // роль, права, regionScope
    @Actor() actor: ActorContext,                        // для аудита: кто, IP, User-Agent, X-Request-Id
  ) {
    return this.baskets.update(id, body, admin.regionScope, actor);
  }
}
```

- **Порядок guard'ов:** `OriginGuard` (CSRF) → `AdminSessionGuard` (cookie → сессия → principal) → `PermissionsGuard` (`@RequirePermissions`).
  Маршруты без сессии (вход, выход) — `@AdminPublicController`. Тест `openapi.e2e-spec.ts` падает, если метод `/admin` без cookie-схемы.
- **Матрица прав** — только `src/modules/access/permission-matrix.ts`. Роли в коде не сравнивайте (`role === 'super'`), проверяйте право.
  Новое право — вместе с контрактом и списком `PERMISSIONS` админки.
- **Регионы:** сервис получает `RegionScope` (из `admin.regionScope`) и обязан
  фильтровать списки `scope.whereRegion(table.regionId)` и проверять объект `scope.assertRegion(row.regionId)` → 403 `FORBIDDEN`
  с `details.reason = region_not_allowed`. Суперадмин — `RegionScope.all()`.
- **CSRF:** POST/PUT/PATCH/DELETE админки принимаются только с `Origin`/`Referer` из `CORS_ORIGINS` или с хоста API
  (403 `ORIGIN_NOT_ALLOWED`); запросы без обоих заголовков (curl, сервер-сервер) проходят — браузер на кросс-доменный POST
  Origin присылает всегда, плюс cookie `SameSite=Lax`.
- **Аудит:** любое изменение данных админкой — `AuditService.record({ actor, entity, entityId, action, diff }, tx)` в той же
  транзакции. `diff` — `diffFields(before, after, keys)`; пароли, хеши и токены вырезаются автоматически.
- **Время** — только из `Clock` (в тестах — `FakeClock`), не `new Date()`; сроки и пороги — из `ParametersService`.

## Mini App и внутренний API бота

```ts
@AppController('tasks', ApiTag.AppTasks)               // /api/v1/app/tasks, Bearer-сессия (глобальный AppSessionGuard)
export class AppTasksController {
  @Get()
  list(@CurrentOperator() operator: AuthenticatedOperator) { … }   // operator.operatorId
}

@InternalBotController('', ApiTag.InternalBot)          // /api/v1/internal/bot, ServiceTokenGuard (X-Internal-Token)
export class BotInternalController { … }
```

- `/app/**` защищены всегда — даже контроллер без декоратора (аудитория определяется по пути). Публичный вход — `@AppPublicController`.
- Сессия Mini App проверяется по БД на каждом запросе: отключённый оператор получает 403 `OPERATOR_REVOKED` (с контактом),
  истёкшая сессия — 401 `SESSION_EXPIRED` (Mini App тихо входит заново с текущим initData).
- Внутренний API: бизнес-исходы — `200` со `status`, ошибки — только 401/422/5xx; запросы бота повторяются, поэтому
  изменяющие методы идемпотентны.
- Изменения доступа оператора пишут `access_events` (`AccessJournalService.record(entry, tx)`) и аудит в одной транзакции.

## Закупочная цена и оборот (BE-1.07)

Поля `purchase_price*`, `turnover*`, `sales_volume*` (правило — `src/common/security/commercial-fields.ts`):

1. **Mini App (`/app`)** — не объявляются в схемах ответов вообще. Тест `openapi.e2e-spec.ts` проходит по всем схемам
   ответов `/api/v1/app/...` (с `$ref`, массивами, `allOf/anyOf/oneOf`) и падает при таком поле.
2. **Админка** — поле объявляется через `commercialField(z.number(), 'Закупочная цена за единицу, сум.', 11666.6256)`:
   необязательное, с пометкой о праве `purchase_price.view` в описании.
3. **Страховка** — глобальный `CommercialFieldsInterceptor` вырезает такие поля из любого ответа, кроме админки с правом
   `purchase_price.view` (для `/api/v1/app/...` — всегда, даже без метаданных). Сервис может не думать о праве,
   но репозитории Mini App всё равно не подключают `basket_item_commercials`.

## Ошибки

- Бросайте `new DomainException(ErrorCode.X, details?)` — статус и тексты RU/UZ/EN берутся из каталога.
- Новый код: `src/common/errors/error-code.enum.ts` → статус в `error-catalog.ts` → тексты в
  `messages/ru.ts`, `uz.ts`, `en.ts` (TypeScript не даст пропустить язык). Таблица кодов в описании
  API строится из каталога автоматически.
- `details` — объект с данными для UI (`{ locked_by_name, locked_until }`), без внутренних сведений.
  Пример details для Swagger: `@ApiErrorResponse(ErrorCode.TASK_LOCKED, { details: {...}, description })`
  или общий пример в `src/common/swagger/error-examples.ts`.
- Ошибки валидации формирует пайп: 422 `VALIDATION_FAILED`, `details.fields[] = { path, code, message }`.
  Фронтенд переводит по `code` (коды zod), `message` — технический английский текст.
- Необработанное исключение → 500 `INTERNAL_ERROR` с `details: null`; стек пишется только в лог.

## Пагинация

```ts
const OperatorsQuerySchema = PaginationQuerySchema.extend({
  region_id: z.uuid().optional().meta({ description: 'Фильтр по региону.' }),
});
const OperatorPageSchema = paginatedResponseSchema(OperatorSchema, 'OperatorPage');

@Get()
@ApiOkResponse({ description: 'Страница операторов.', standardSchema: OperatorPageSchema })
list(@Query({ schema: OperatorsQuerySchema }) query: OperatorsQuery) { … }
```

Ответ — `{ items, meta: { page, page_size, total, total_pages } }` (`toPaginationMeta`, `toPaginationOffset`).

## Прочее

- Время — `timestamptz` в БД и ISO 8601 со смещением в API; бизнес-даты считаются в `APP_TZ` (Asia/Tashkent).
- Деньги — в сумах, единица указывается в description поля.
- Не используйте `@ApiProperty`/классы DTO и `any`; не пишите строки ошибок в коде — только каталог.
- После изменения контракта: `bun run openapi:export` и закоммитьте `openapi.json`.
