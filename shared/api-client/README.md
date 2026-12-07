# @pm/api-client

Типизированный клиент API «Мониторинг цен Korzinka» для админки и Mini App. Типы — из `backend/openapi.json` (openapi-typescript), запросы — openapi-fetch. Руками типы не пишутся.

## Генерация типов

```bash
bun run api:generate      # из корня: openapi:export бэкенда + генерация src/generated/schema.ts
bun run --cwd shared/api-client generate   # только типы, из готового backend/openapi.json
```

`src/generated/schema.ts` коммитится. После изменения контракта бэкенда: `bun run api:generate` и коммит обоих файлов (`backend/openapi.json` и `schema.ts`). Если бэкенд добавил или убрал код ошибки, `tsc` подскажет, где обновить `ERROR_CODES` (`src/parse-error.ts`).

## Подключение

В `admin/` и `web-app/` добавить зависимость `"@pm/api-client": "workspace:*"` (`bun add "@pm/api-client@workspace:*"` внутри приложения), затем создать клиент один раз в `src/shared/api/`:

```ts
// admin/src/shared/api/client.ts — сессия в cookie
import { createApiClient } from "@pm/api-client";

export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_URL,
  auth: "cookie",
  onUnauthorized: () => redirectToLogin(),
});

// web-app/src/shared/api/client.ts — Bearer-токен Mini App
export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_URL,
  auth: { getToken: () => sessionStore.token },
  refreshAuth: () => session.silentRelogin(), // true — запрос повторится один раз
  onUnauthorized: () => showReopenScreen(),
});
```

`auth: "cookie"` — `credentials: "include"` (на бэкенде нужен CORS с credentials). `{ getToken }` — заголовок `Authorization: Bearer <token>`; `getToken` может быть асинхронной и вернуть `null`.

Опции: `refreshAuth(): Promise<boolean>` — асинхронное восстановление сессии на 401: параллельные 401 делят один вызов, при `true` исходный запрос повторяется один раз с новым токеном из `getToken`, при `false`/ошибке вызывается `onUnauthorized` и бросается `ApiError`. Не подключайте его клиенту, который сам выполняет вход (иначе вход ждёт сам себя); `timeoutMs` — таймаут запроса (`NetworkError`); `onUnauthorized(error)` (вызывается на любой 401 перед броском ошибки), `requestIdHeader` (по умолчанию `X-Request-Id`), `createRequestId` (по умолчанию `crypto.randomUUID`), `fetch` (подмена в тестах).

## Пример запроса

```ts
import { getErrorMessage, hasErrorCode, isApiError } from "@pm/api-client";

try {
  const { data } = await api.GET("/api/v1/health"); // data: тип из схемы, путь проверяется компилятором
} catch (error) {
  if (hasErrorCode(error, "VALIDATION_FAILED")) {
    console.log(error.details); // поля с ошибками
  }
  toast(getErrorMessage(error, locale)); // locale: "ru" | "uz" | "en"
}
```

С TanStack Query: `queryFn: async () => (await api.GET(path)).data`; ошибки бросаются, поэтому попадают в `error` запроса.

## Ошибки

Клиент **бросает** ошибки (не возвращает `{ error }`), `data` у успешного вызова — всегда тело успеха.

| Класс | Когда | Поля |
| --- | --- | --- |
| `ApiError` | не-2xx со стандартным телом | `code`, `status`, `messageRu/Uz/En`, `details`, `requestId` |
| `UnexpectedResponseError` | не-2xx с нестандартным телом (прокси, HTML) | `status`, `requestId` |
| `NetworkError` | ответа нет: офлайн, CORS, обрыв | `cause`, `requestId` |

`getErrorMessage(error, locale)` — сообщение для пользователя на нужном языке: у `ApiError` текст от бэкенда, у остальных — запасные тексты из словаря `@pm/i18n` (группа `errors`: `network`, `unexpected`, `unknown`). Для проверок: `isApiError`, `isNetworkError`, `isClientError`, `hasErrorCode(error, code)`.

## Request id

Каждый запрос получает `X-Request-Id` (если заголовка нет). id попадает в `requestId` ошибки — его можно показать пользователю для обращения в поддержку. Если сервер вернул свой `X-Request-Id`, берётся он.

## Проверки

```bash
bun test
bunx tsc --noEmit
```
