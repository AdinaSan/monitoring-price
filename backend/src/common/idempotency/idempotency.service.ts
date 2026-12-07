import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import type { z } from 'zod';
import type { DbExecutor } from '../../database/database.types';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-code.enum';
import { addMs, Clock } from '../time/clock';
import {
  IDEMPOTENCY_CLAIM_ATTEMPTS,
  IDEMPOTENCY_KEY_TTL_MS,
  IDEMPOTENCY_PENDING_STALE_MS,
} from './idempotency.constants';
import {
  IdempotencyRepository,
  type IdempotencyRecord,
} from './idempotency.repository';
import { requestFingerprint } from './request-fingerprint';

/** Запрос с заголовком `Idempotency-Key`. Ключ уникален в пределах пользователя. */
export interface IdempotentRequest {
  userId: string;
  key: string;
  method: string;
  /** Логический путь с id ресурса (`/app/rows/0194…`): тот же ключ на другом ресурсе — 422. */
  path: string;
  body: unknown;
}

/** Результат бизнес-операции: ответ (сохраняется) и действия после коммита (события). */
export interface IdempotentOutcome<T> {
  response: T;
  afterCommit?: () => Promise<void>;
}

type Claimed =
  { kind: 'claimed'; id: string } | { kind: 'replay'; body: unknown };

/**
 * Идемпотентность изменяющих запросов `/app` (`backend/docs/api-conventions.md`, ТЗ §11 «офлайн-повторы»):
 *
 * 1. Ключ захватывается отдельной записью «выполняется» (`response_status = null`) — параллельный
 *    повтор получает 409 `IDEMPOTENCY_REQUEST_IN_PROGRESS`.
 * 2. Бизнес-изменение и сохранённый ответ пишутся одной транзакцией — нет окна, где изменение
 *    применено, а ответа нет.
 * 3. Повтор с тем же телом отдаёт сохранённый ответ без выполнения и без событий; другое тело,
 *    метод или путь — 422 `IDEMPOTENCY_KEY_REUSED`.
 * 4. Сохраняются только успешные ответы: при ошибке (409, 422…) запись удаляется, и клиент может
 *    повторить с тем же ключом после исправления (например, взяв маркет заново).
 * 5. Ключ живёт `IDEMPOTENCY_KEY_TTL_MS`; истёкшая или брошенная запись заменяется новой.
 */
@Injectable()
export class IdempotencyService {
  private readonly logger = new Logger(IdempotencyService.name);

  constructor(
    private readonly repository: IdempotencyRepository,
    private readonly clock: Clock,
  ) {}

  async execute<T>(
    request: IdempotentRequest,
    responseSchema: z.ZodType<T>,
    work: (tx: DbExecutor) => Promise<IdempotentOutcome<T>>,
  ): Promise<T> {
    const hash = requestFingerprint(request.method, request.path, request.body);
    const claimed = await this.claim(request, hash);
    if (claimed.kind === 'replay') {
      return responseSchema.parse(claimed.body);
    }
    let outcome: IdempotentOutcome<T>;
    try {
      outcome = await this.repository.transaction(async (tx) => {
        const result = await work(tx);
        await this.repository.complete(tx, claimed.id, {
          status: HttpStatus.OK,
          body: result.response,
          completedAt: this.clock.now(),
        });
        return result;
      });
    } catch (error: unknown) {
      await this.release(claimed.id);
      throw error;
    }
    await outcome.afterCommit?.();
    return outcome.response;
  }

  /** Удаляет истёкшие ключи (для фоновой очистки); возвращает их число. */
  purgeExpired(): Promise<number> {
    return this.repository.deleteExpired(this.clock.now());
  }

  private async claim(
    request: IdempotentRequest,
    hash: string,
  ): Promise<Claimed> {
    for (let attempt = 0; attempt < IDEMPOTENCY_CLAIM_ATTEMPTS; attempt++) {
      const now = this.clock.now();
      const id = await this.repository.claim({
        userId: request.userId,
        key: request.key,
        method: request.method,
        path: request.path,
        hash,
        now,
        expiresAt: addMs(now, IDEMPOTENCY_KEY_TTL_MS),
      });
      if (id !== undefined) {
        return { kind: 'claimed', id };
      }
      const existing = await this.repository.find(request.userId, request.key);
      if (existing === undefined) {
        continue;
      }
      if (this.isAbandoned(existing, now)) {
        await this.repository.delete(existing.id);
        continue;
      }
      return { kind: 'replay', body: this.storedResponse(existing, hash) };
    }
    throw new DomainException(ErrorCode.IDEMPOTENCY_REQUEST_IN_PROGRESS);
  }

  private storedResponse(existing: IdempotencyRecord, hash: string): unknown {
    if (existing.requestHash !== hash) {
      throw new DomainException(ErrorCode.IDEMPOTENCY_KEY_REUSED, {
        method: existing.requestMethod,
        path: existing.requestPath,
      });
    }
    if (existing.responseStatus === null) {
      throw new DomainException(ErrorCode.IDEMPOTENCY_REQUEST_IN_PROGRESS);
    }
    return existing.responseBody;
  }

  private isAbandoned(existing: IdempotencyRecord, now: Date): boolean {
    if (existing.expiresAt.getTime() <= now.getTime()) {
      return true;
    }
    const pendingSince = existing.createdAt.getTime();
    return (
      existing.responseStatus === null &&
      now.getTime() - pendingSince >= IDEMPOTENCY_PENDING_STALE_MS
    );
  }

  private async release(id: string): Promise<void> {
    try {
      await this.repository.delete(id);
    } catch (error: unknown) {
      this.logger.error({ err: error }, 'idempotency key release failed');
    }
  }
}
