/**
 * Теги OpenAPI. Соглашение по именам:
 * - `System` — служебные эндпоинты (health);
 * - `App · <Раздел>` — Mini App оператора (`/api/v1/app/...`);
 * - `Admin · <Раздел>` — админка офиса (`/api/v1/admin/...`);
 * - `Internal · <Раздел>` — внутренний API для Telegram-бота.
 */
export enum ApiTag {
  System = 'System',
  AppAuth = 'App · Auth',
  AdminOperators = 'Admin · Operators',
  InternalBot = 'Internal · Bot',
  AdminAuth = 'Admin · Auth',
  AdminProfile = 'Admin · Profile',
  AdminUsers = 'Admin · Users',
  AdminRoles = 'Admin · Roles',
  AdminRegions = 'Admin · Regions',
  AdminAudit = 'Admin · Audit',
  // locations
  AdminLocations = 'Admin · Settings · Locations',
  AdminOurStores = 'Admin · Settings · Our stores',
  // catalog
  AdminCatalog = 'Admin · Settings · Catalog',
  AdminParameters = 'Admin · Settings · Parameters',
  AdminPromoTypes = 'Admin · Settings · Promo types',
  AdminNotifications = 'Admin · Settings · Notifications',
  AdminBot = 'Admin · Settings · Bot',
  AdminMetrics = 'Admin · Settings · Metrics',
  AdminIndexes = 'Admin · Indexes',
  AdminExports = 'Admin · Exports',
  // waves
  AdminBaskets = 'Admin · Settings · Baskets',
  AdminBasketVersions = 'Admin · Settings · Basket versions',
  AdminWaves = 'Admin · Waves',
  AdminAssignments = 'Admin · Assignments',
  AdminQueues = 'Admin · Queues',
  // locks
  AppTasks = 'App · Tasks',
  AppEvents = 'App · Events',
  AdminLocks = 'Admin · Locks',
  AdminEvents = 'Admin · Events',
  // rows
  AppRows = 'App · Rows',
  AdminReview = 'Admin · Review',
  // scan
  AppScan = 'App · Scan',
  // dashboard, photos
  AdminDashboard = 'Admin · Dashboard',
  AdminPhotos = 'Admin · Photos',
  // widgets, promo history
  AdminWidgets = 'Admin · Widgets',
}

export interface ApiTagInfo {
  name: ApiTag;
  description: string;
}

export const API_TAGS: readonly ApiTagInfo[] = [
  {
    name: ApiTag.AppAuth,
    description:
      'Вход оператора в Mini App по Telegram `initData` и профиль: сервер проверяет подпись токеном бота и срок `auth_date`, выдаёт Bearer-токен сессии (`miniAppSession`). Отключённый офисом оператор получает 403 `OPERATOR_REVOKED` сразу — все его сессии гаснут.',
  },
  {
    name: ApiTag.AdminAuth,
    description:
      'Вход в админку по логину и паролю и выход. Сессия — HttpOnly cookie `pm_admin_session`; после 5 неудачных попыток подряд вход блокируется на 15 минут (параметры системы).',
  },
  {
    name: ApiTag.AdminProfile,
    description:
      'Текущий пользователь (`Me`: роль, регионы, права) и его активные сеансы — экран «Мой профиль».',
  },
  {
    name: ApiTag.AdminUsers,
    description:
      'Сотрудники офиса (менеджер, утверждающий, суперадмин): список, создание, роль и регионы, отключение, сброс пароля. Только суперадмин (`users.manage`). Операторы — в разделе «Операторы».',
  },
  {
    name: ApiTag.AdminOperators,
    description:
      'Операторы и их доступ: создание с приглашением, перевыпуск и отзыв ссылки, отвязка и восстановление, журнал доступа. Ссылка-приглашение `https://t.me/<бот>?start=<токен>` показывается только в ответе создания/перевыпуска — офис копирует её или отправляет кнопкой «Поделиться» (SMS нет, Q-12). Менеджер видит операторов своих регионов (`operators.view` / `operators.manage`).',
  },
  {
    name: ApiTag.AdminRoles,
    description:
      'Матрица прав «роль → права» для экрана «Роли» (только чтение; источник — сервер).',
  },
  {
    name: ApiTag.AdminRegions,
    description:
      'Регионы в зоне видимости текущего пользователя: суперадмин — все, остальные — назначенные.',
  },
  {
    name: ApiTag.AdminAudit,
    description:
      'Журнал аудита: кто, когда и что изменил (роли, регионы, отключение, сброс пароля, завершение сеансов). Только суперадмин.',
  },
  // catalog
  {
    name: ApiTag.AdminCatalog,
    description:
      'Справочник: категории (код SAP, название на трёх языках, группа PI) и SKU (код SAP или ручной `M-NNNNNN`, фасовка, спецификация «что искать», EAN, КМ). Только суперадмин (`settings.manage`). Архив вместо удаления: история волн сохраняется.',
  },
  {
    name: ApiTag.AdminParameters,
    description:
      'Параметры системы: пороги, сроки, расписания. Экран «Параметры»: тип, значение, значение по умолчанию, единица, допустимый диапазон. Изменение — суперадмин (`settings.manage`), попадает в аудит и действует не позже чем через 30 секунд.',
  },
  {
    name: ApiTag.AdminPromoTypes,
    description:
      'Типы промо: названия, правило учёта в PI (`count`, `separate`, `exclude`), механика N+M, поля ввода оператора, видимость и порядок. Только суперадмин (`settings.manage`).',
  },
  {
    name: ApiTag.AdminNotifications,
    description:
      'Шаблоны уведомлений («Настройки → Телеграм-бот»): включение, тексты на 3 языках и кнопка; тексты по умолчанию — из макета, правки офиса хранятся отдельно и сбрасываются. Только суперадмин (`settings.manage`).',
  },
  {
    name: ApiTag.AdminBot,
    description:
      'Статус Telegram-бота («Настройки → Телеграм-бот»): онлайн или не в сети по последнему пульсу (heartbeat). Только суперадмин (`settings.manage`).',
  },
  {
    name: ApiTag.AdminExports,
    description:
      'Выгрузки xlsx по шаблону `upd.xlsx` (BE-5.10): очередь, история, скачивание, повтор; ссылки на фото — «только для админки» или временные с отзывом (BE-5.11). Право `export.create`.',
  },
  {
    name: ApiTag.AdminIndexes,
    description:
      'Прайс-индекс (PI) волны по сетям, регионам, категориям и КМ на формулах из «Метрики и формулы» (BE-5.07, Q-41, Q-48): черновик и официальный по утверждённым маркетам, снимок с версией формулы. Право `indexes.view`, данные только своих регионов.',
  },
  {
    name: ApiTag.AdminMetrics,
    description:
      'Справочник метрик и формул («Настройки → Метрики и формулы», Q-48): формулы в стиле Excel для PI, медианы, покрытия и других метрик дашбордов, индексов и выгрузки. Стандартные метрики из ТЗ меняются и сбрасываются, свои — добавляются. Только суперадмин (`settings.manage`).',
  },
  {
    name: ApiTag.AdminLocations,
    description:
      'Настройки «Конкуренты» и «Регионы и города»: регионы, города, сети конкурентов и базары, маркеты конкурентов с привязкой корзин и парой «наш магазин — маркет». Чтение — любая офисная роль в зоне своих регионов; изменение — только суперадмин (`settings.manage`). Удаления нет: записи архивируются, история цен и PI сохраняется.',
  },
  {
    name: ApiTag.AdminOurStores,
    description:
      'Наши магазины Korzinka (K097, K083, K102…) и их цены по позициям корзины First Price. База сравнения для базаров: PI базара считается к цене парного нашего магазина. Чтение — офисные роли в зоне своих регионов; изменение — только суперадмин (`settings.manage`).',
  },
  // waves
  {
    name: ApiTag.AdminBaskets,
    description:
      'Корзины (суперадмин, `settings.manage`): код, название, ответственный, архив; расписание волн (частота, день старта, срок сбора), конкуренты и маркеты, где корзина собирается. **Все изменения действуют со следующей волны** (ТЗ §7, правило 5): генератор читает расписание, конкурентов и маркеты в момент создания волны и фиксирует их в ней; текущая волна дособирается по старым параметрам.',
  },
  {
    name: ApiTag.AdminBasketVersions,
    description:
      'Версии корзины (BE-2.05): загрузка xlsx по шаблону upd.xlsx (Сап код, РЦ, цена без РМ, срок РМ, объём продаж, закуп) с проверкой по строкам и сравнением с активной версией, применение только без ошибок, история версий, состав и сравнение любых двух версий. Новая версия становится активной сразу, но **текущая волна дособирается по своей версии** (ТЗ §7, правило 5): состав и веса из новой версии возьмёт следующая волна. Закуп и объём продаж — только с правом `purchase_price.view`. Загрузка — суперадмин (`settings.manage`), чтение — все офисные роли (`dashboard.view`).',
  },
  {
    name: ApiTag.AdminWaves,
    description:
      'Волны сбора (ТЗ §3, Q-07, Q-08): волна (для пользователя — «сбор») — один проход по корзине со стартом и сроком; у корзины их может быть несколько в одну ISO-неделю и одновременно (Q-63), неделя старта — признак для отчётов. Создаются планировщиком по расписанию корзины (Asia/Tashkent) или вручную суперадмином; фиксируют версию корзины (веса SKU) и список конкурентов. Список, карточка со счётчиками статусов маркетов, задания волны, досрочное закрытие. Менеджер видит только задания своих регионов.',
  },
  {
    name: ApiTag.AdminAssignments,
    description:
      'Назначение операторов на маркеты (Q-06): постоянное закрепление «маркет → оператор» применяется к каждой новой волне; разовое назначение на задание конкретной волны перекрывает постоянное. Один постоянный оператор на маркет (Q-30). Менеджер — только маркеты и операторы своих регионов (`operators.manage`).',
  },
  {
    name: ApiTag.AdminQueues,
    description:
      'Фоновые задачи BullMQ (суперадмин, `settings.manage`): состояние планировщика, счётчики очередей, упавшие задачи и их повтор, ручной запуск тика планировщика (создание волн по расписанию и закрытие по сроку).',
  },
  // locks
  {
    name: ApiTag.AppTasks,
    description:
      'Мои задания и блокировка маркета (ТЗ §4 «Мои задания», §7 правила 1–2): назначенные маркеты активных волн и свободные маркеты региона (если включён `free_store_choice_enabled`), взять маркет (`take`) и освободить (`release`). Один маркет + корзина в волне — один оператор, у оператора — один маркет. Без активности `lock_timeout_minutes` (180) маркет освобождается сам, за `lock_reminder_minutes` (15) — напоминание в бот; данные сохраняются.',
  },
  {
    name: ApiTag.AppEvents,
    description:
      'Живые события для Mini App (SSE, `text/event-stream`): статусы строк и маркетов, блокировки. После переподключения клиент перезапрашивает данные — возобновления по `Last-Event-ID` нет. Контракт — `backend/docs/contracts/realtime-events.md`.',
  },
  {
    name: ApiTag.AdminLocks,
    description:
      'Блокировки маркетов для офиса: «Сейчас в маркетах» → «Снять блокировку» (ТЗ §5, §7 правило 1). Менеджер — только свои регионы (`operators.manage`), суперадмин — все. Данные оператора сохраняются.',
  },
  {
    name: ApiTag.AdminEvents,
    description:
      'Живые события для админки (SSE, `text/event-stream`): строки, статусы маркетов, блокировки — только по регионам пользователя. Контракт — `backend/docs/contracts/realtime-events.md`.',
  },
  // rows
  {
    name: ApiTag.AppRows,
    description:
      'Сбор цен оператором (S3): строки задания с фильтрами и прошлой ценой, сохранение строки (наличие, цены, комментарий), «✓ Актуально» и «Остальные N — актуальны». Запись — только при активной блокировке маркета за оператором (409 `TASK_NOT_LOCKED_BY_YOU`) и с заголовком `Idempotency-Key` (офлайн-повторы). Предупреждения «отличие от прошлой цены» и «лишний ноль» ставят статус «Внимание» и просят фото ценника. Закупочная цена, объём продаж и оборот сюда не попадают никогда. Контракт — `backend/docs/contracts/app-collection.md`.',
  },
  {
    name: ApiTag.AppScan,
    description:
      'Сканер штрихкода оператора (этап 2, BE-7.02): что за штрихкод в задании — SKU корзины (`in_basket`), ранее привязанный аналог (`analog`) или неизвестный (`not_found`), и привязка неизвестного кода как аналога SKU корзины. Привязка хранится по ключу (штрихкод, сеть конкурента, регион) и действует в следующих волнах. Чтение блокировку маркета не продлевает, привязка — продлевает и требует блокировки за оператором (409 `TASK_NOT_LOCKED_BY_YOU`). Закупочная цена и оборот не отдаются. Контракт — `web-app/docs/scan-contract.md`.',
  },
  {
    name: ApiTag.AdminReview,
    description:
      'Проверка и утверждение офисом (S5): маркеты волны и строки, принять (с правкой цены), вернуть на доработку с причиной, «Спасибо», «Принять выбранные», передать на утверждение, утвердить по принципу четырёх глаз; история строки (ТЗ §7, правило 7). Менеджер — свои регионы (`review.view`, `review.edit`), утверждающий — `review.approve`.',
  },
  {
    name: ApiTag.AdminDashboard,
    description:
      'Дашборд офиса (ТЗ §5): ход волны по регионам, покрытие (метрика `coverage` из справочника), сбор по дням, матрица покрытия «маркет × корзина», «Требуют внимания», «Сейчас в маркетах». Волны группируются по ISO-неделе старта (Q-07). Все офисные роли (`dashboard.view`), только свои регионы.',
  },
  {
    name: ApiTag.AdminPhotos,
    description:
      'Фото ценников и полок (ТЗ §5 «Фото»): лента с фильтрами (волна, регион, маркет, корзина, SKU, оператор) и коллаж по SKU — фото одного SKU по маркетам волны с мин., медианой и макс. ценой (формулы справочника метрик). Ссылки на файлы — подписанные и короткоживущие. Все офисные роли (`photos.view`), только свои регионы.',
  },
  {
    name: ApiTag.AdminWidgets,
    description:
      'Виджеты дашборда (BE-7.04) и история промо конкурентов (BE-7.03): каталог виджетов, данные каждого виджета (`GET /admin/widgets/{type}`, у каждого типа свои фильтры и форма ответа с полем-дискриминатором `type`), эпизоды акций по SKU. Цены — наблюдённые в маркетах конкурентов (без правил PI). Раскладка дашборда — `GET/PUT /admin/dashboard/layout` (тег «Admin · Dashboard»). Все офисные роли (`dashboard.view`), только свои регионы. Закупочная цена и оборот не отдаются.',
  },
  {
    name: ApiTag.InternalBot,
    description:
      'Внутренний API для Telegram-бота (контракт `bot/docs/internal-api.md`): проверка ссылки-приглашения, активация по номеру телефона, статус пользователя по `telegram_id`, язык. Только сервер-сервер, заголовок `X-Internal-Token` (схема `serviceToken`), без cookie и CSRF. Бизнес-исходы (номер не совпал, ссылка устарела, доступ отключён) — `200` с полем `status`/`state`, не ошибки.',
  },
  {
    name: ApiTag.System,
    description:
      'Служебные эндпоинты: проверка живости и готовности сервиса для оркестратора и мониторинга. Без авторизации.',
  },
];

export interface ApiTagGroup {
  name: string;
  tags: readonly ApiTag[];
}

/**
 * Группы тегов (`x-tagGroups`) для боковой панели Scalar.
 * Новые теги App/Admin/Internal добавляйте в соответствующую группу;
 * группы без тегов в документ не попадают.
 */
export const API_TAG_GROUPS: readonly ApiTagGroup[] = [
  {
    name: 'Mini App оператора',
    tags: [
      ApiTag.AppAuth,
      // locks
      ApiTag.AppTasks,
      ApiTag.AppEvents,
      // rows
      ApiTag.AppRows,
      // scan
      ApiTag.AppScan,
    ],
  },
  {
    name: 'Админка',
    tags: [
      ApiTag.AdminAuth,
      ApiTag.AdminProfile,
      ApiTag.AdminUsers,
      ApiTag.AdminOperators,
      ApiTag.AdminRoles,
      ApiTag.AdminRegions,
      ApiTag.AdminAudit,
      ApiTag.AdminLocations,
      ApiTag.AdminOurStores,
      // catalog
      ApiTag.AdminCatalog,
      ApiTag.AdminParameters,
      ApiTag.AdminPromoTypes,
      // waves
      ApiTag.AdminBaskets,
      ApiTag.AdminBasketVersions,
      ApiTag.AdminWaves,
      ApiTag.AdminAssignments,
      ApiTag.AdminQueues,
      // locks
      ApiTag.AdminLocks,
      ApiTag.AdminEvents,
      // rows
      ApiTag.AdminReview,
      // dashboard, photos
      ApiTag.AdminDashboard,
      ApiTag.AdminPhotos,
      // widgets, promo history
      ApiTag.AdminWidgets,
    ],
  },
  { name: 'Внутренний API (бот)', tags: [ApiTag.InternalBot] },
  { name: 'Система', tags: [ApiTag.System] },
];
