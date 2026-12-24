/** Сущность записи аудита — имя таблицы (схема audit_log). */
export enum AuditEntity {
  Users = 'users',
  Sessions = 'sessions',
  // locations
  Regions = 'regions',
  Cities = 'cities',
  Chains = 'chains',
  Stores = 'stores',
  OurStores = 'our_stores',
  OurStorePrices = 'our_store_prices',
  // catalog
  Categories = 'categories',
  Skus = 'skus',
  /** Цены SKU в наших магазинах — одни на все корзины (Q-61). */
  SkuStorePrices = 'sku_store_prices',
  /** Продажи и закуп SKU по сети (Q-61). */
  SkuSales = 'sku_sales',
  PromoTypes = 'promo_types',
  SystemParameters = 'system_parameters',
  // waves
  Baskets = 'baskets',
  BasketSchedules = 'basket_schedules',
  /** Версии корзины: загрузка xlsx (BE-2.05). */
  BasketVersions = 'basket_versions',
  Waves = 'waves',
  Tasks = 'tasks',
  StoreAssignments = 'store_assignments',
  /** Задачи фоновых очередей (BullMQ) — не таблица БД. */
  QueueJobs = 'queue_jobs',
  // locks
  /** Блокировки маркетов: снятие офисом (BE-3.03). */
  TaskLocks = 'task_locks',
  // notifications
  /** Шаблоны уведомлений: тексты и включение (BE-4.09). */
  NotificationTemplates = 'notification_templates',
  /** Справочник метрик и формул (BE-5.17). */
  Metrics = 'metrics',
  /** Прошлые волны из Excel для трендов PI (BE-11.04). */
  HistoryWaves = 'history_waves',
}

/** Код действия в журнале аудита. */
export enum AuditAction {
  Create = 'create',
  Update = 'update',
  /** Изменены роль или регионы сотрудника (журнал доступа, ТЗ §2). */
  RoleChange = 'role_change',
  Disable = 'disable',
  Enable = 'enable',
  /** Суперадмин задал новый пароль; сам пароль в журнал не пишется. */
  PasswordReset = 'password_reset',
  /** Завершён один сеанс. */
  SessionRevoke = 'session_revoke',
  /** Завершены все сеансы, кроме текущего. */
  SessionRevokeOthers = 'session_revoke_others',
  /** Оператору выдана новая ссылка-приглашение (перевыпуск или восстановление). */
  Invite = 'invite',
  /** Офис отозвал действующую ссылку-приглашение оператора. */
  InviteRevoke = 'invite_revoke',
  // locations
  Archive = 'archive',
  Restore = 'restore',
  Delete = 'delete',
  /** Установлена пара «наш магазин — маркет конкурента». */
  Pair = 'pair',
  Unpair = 'unpair',
  // catalog
  Reorder = 'reorder',
  /** Пакетная загрузка справочника (xlsx, SAP). */
  Import = 'import',
  /** Суперадмин завершил все сеансы другого сотрудника. */
  SessionRevokeAll = 'session_revoke_all',
  // waves
  /** Объект перенесён в архив (мягкое удаление). */
  /** Объект возвращён из архива. */
  /** Связь добавлена (конкурент или маркеты корзины). */
  Link = 'link',
  /** Связь снята (конкурент или маркеты корзины). */
  Unlink = 'unlink',
  /** Волна создана по расписанию или вручную. */
  Generate = 'generate',
  /** Волна закрыта (по сроку или досрочно). */
  Close = 'close',
  /** Оператор назначен на маркет (постоянно или разово). */
  Assign = 'assign',
  /** Назначение снято. */
  Unassign = 'unassign',
  /** Суперадмин повторил упавшую фоновую задачу. */
  Retry = 'retry',
  /** Суперадмин запустил фоновую задачу вручную (тик планировщика). */
  Run = 'run',
  // locks
  /** Офис снял блокировку маркета с оператора. */
  Unlock = 'unlock',
}
