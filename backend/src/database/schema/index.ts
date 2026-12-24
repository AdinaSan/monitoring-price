/*
 * Схема БД Drizzle: таблица или группа таблиц одного агрегата — в своём файле этой папки.
 * drizzle-kit и клиент Drizzle читают таблицы только из этого файла.
 * Общие колонки — columns.helpers.ts и entity-columns.ts, enum — enums.ts.
 * Обзор таблиц — backend/README.md, раздел «Схема БД».
 */
export * from './enums';

// Пользователи, доступ, аудит
export * from './users';
export * from './regions';
export * from './auth';
export * from './invitations';
export * from './audit';

// Справочники
export * from './stores';
export * from './catalog';
export * from './sku-pricing';
export * from './promo';

// Корзины и волны
export * from './baskets';
export * from './basket-versions';
export * from './waves';
export * from './imports';
export * from './history';

// Сбор цен
export * from './tasks';
export * from './task-rows';
export * from './row-events';
export * from './photos';
export * from './idempotency';

// Индексы, выгрузки, уведомления, параметры
export * from './pi';
export * from './exports';
export * from './notifications';
export * from './settings';
// locks
export * from './bot-outbox';
export * from './bot-status';
export * from './metrics';
export * from './dashboard';
export * from './scan';
