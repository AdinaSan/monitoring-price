/** Шаблоны путей роутера. Экран «Мои задания» — корневой. */
export const ROUTES = {
  root: "/",
  tasks: "/tasks",
  skuList: "/tasks/:taskId/skus",
  skuCard: "/tasks/:taskId/skus/:rowId",
  scanner: "/tasks/:taskId/scan",
  lockLost: "/tasks/:taskId/lock-lost",
  photos: "/tasks/:taskId/photos",
  photoNew: "/tasks/:taskId/photos/new",
  photoTag: "/tasks/:taskId/photos/:photoId/tag",
  summary: "/tasks/:taskId/summary",
  state: "/states/:kind",
} as const;

/** Построители путей с подстановкой параметров. */
export const paths = {
  skuList: (taskId: string) => `/tasks/${taskId}/skus`,
  skuCard: (taskId: string, rowId: string) => `/tasks/${taskId}/skus/${rowId}`,
  /** Сканер штрихкода (этап 2); `search` — фильтр списка (`?status=…&q=…`), чтобы вернуться к нему. */
  scanner: (taskId: string, search = "") => `/tasks/${taskId}/scan${search}`,
  lockLost: (taskId: string) => `/tasks/${taskId}/lock-lost`,
  photos: (taskId: string) => `/tasks/${taskId}/photos`,
  /** Камера; `rowId` — снимок из карточки, сразу к этой строке. */
  photoNew: (taskId: string, rowId?: string) =>
    `/tasks/${taskId}/photos/new${rowId ? `?row=${rowId}` : ""}`,
  photoTag: (taskId: string, photoId: string) => `/tasks/${taskId}/photos/${photoId}/tag`,
  summary: (taskId: string) => `/tasks/${taskId}/summary`,
  state: (kind: string) => `/states/${kind}`,
} as const;
