import type { RequestMeta } from './request-meta';

/**
 * Кто и откуда выполняет изменение — для журнала аудита и полей «кто изменил».
 * Сервисы получают этот объект и не знают про HTTP (в контроллере — `@Actor()`).
 */
export interface ActorContext extends RequestMeta {
  readonly actorId: string;
}
