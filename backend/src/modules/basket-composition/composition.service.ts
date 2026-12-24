import { Injectable } from '@nestjs/common';
import { BasketComposition, type SkuSet } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import type { DbExecutor } from '../../database/database.types';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { formatLocalDate } from '../waves/schedule/local-date';
import { localDateOf } from '../waves/schedule/time-zone';
import { CompositionRepository } from './composition.repository';
import { CompositionWriter } from './composition.writer';
import {
  buildComposition,
  compositionCounts,
  compositionDiff,
  compositionSignature,
  type CompositionCounts,
  type DesiredSku,
  type DesiredStorePrice,
} from './domain/composition';

/** Откуда берётся состав: набор справочника или свой список. */
export type CompositionSource =
  | { composition: BasketComposition.Set; setCode: SkuSet }
  | { composition: BasketComposition.List; skuIds: readonly string[] };

export interface DesiredComposition {
  skus: DesiredSku[];
  prices: DesiredStorePrice[];
}

export interface CompositionState {
  composition: BasketComposition;
  setCode: SkuSet | null;
  /** Что получится при сборке сейчас; null — состав из файла. */
  counts: CompositionCounts | null;
  /** Отличие будущего состава от активной версии; null — состав из файла. */
  pending: { added: number; removed: number; valuesChanged: boolean } | null;
}

export interface RefreshOutcome {
  /** Активная версия после сборки; null — версии нет (в наборе или списке нет SKU). */
  versionId: string | null;
  /** true — создана новая версия. */
  changed: boolean;
}

/**
 * Состав корзины из справочника (Q-61): SKU набора или свой список, цены и продажи — из общего
 * файла «Цены и продажи». Версия пересобирается при сохранении корзины и перед каждым сбором;
 * сбор запоминает свою версию, поэтому идущие сборы не меняются.
 */
@Injectable()
export class CompositionService {
  constructor(
    private readonly repository: CompositionRepository,
    private readonly writer: CompositionWriter,
    private readonly audit: AuditService,
    private readonly clock: Clock,
    private readonly config: AppConfigService,
  ) {}

  /** Что войдёт в корзину с таким источником — для мастера, до создания корзины. */
  async preview(source: CompositionSource): Promise<CompositionCounts> {
    const { executor } = this.repository;
    const refs =
      source.composition === BasketComposition.Set
        ? await this.repository.skusOfSet(executor, source.setCode)
        : await this.repository.skusByIds(executor, source.skuIds);
    const desired = await this.enrich(executor, refs);
    return compositionCounts(desired.skus, desired.prices);
  }

  async state(basketId: string): Promise<CompositionState> {
    const { executor } = this.repository;
    const basket = await this.repository.source(executor, basketId);
    if (basket === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    if (basket.composition === BasketComposition.File) {
      return {
        composition: basket.composition,
        setCode: null,
        counts: null,
        pending: null,
      };
    }
    const desired = await this.desired(executor, basket);
    const active = await this.repository.activeComposition(executor, basketId);
    const next = buildComposition(desired.skus, desired.prices);
    const diff = compositionDiff(
      active?.items.map((item) => item.skuId) ?? [],
      next.items.map((item) => item.skuId),
    );
    return {
      composition: basket.composition,
      setCode: basket.setCode,
      counts: compositionCounts(desired.skus, desired.prices),
      pending: {
        ...diff,
        valuesChanged:
          active === undefined ||
          compositionSignature(active) !== compositionSignature(next),
      },
    };
  }

  /**
   * Задаёт источник состава и сразу собирает версию. Вызывается в транзакции, где корзина уже
   * заблокирована. Переход на «из файла» оставляет активную версию как есть.
   */
  async setSource(
    tx: DbExecutor,
    basketId: string,
    source: CompositionSource | { composition: BasketComposition.File },
    actor: ActorContext,
  ): Promise<RefreshOutcome | null> {
    const now = this.clock.now();
    await this.repository.saveSource(tx, basketId, {
      composition: source.composition,
      setCode:
        source.composition === BasketComposition.Set ? source.setCode : null,
      actorId: actor.actorId,
    });
    await this.writer.replaceSkus(
      tx,
      basketId,
      source.composition === BasketComposition.List ? source.skuIds : [],
      now,
    );
    await this.audit.record(
      {
        actor,
        entity: AuditEntity.Baskets,
        entityId: basketId,
        action: AuditAction.Update,
        diff: {
          composition: source.composition,
          set_code:
            source.composition === BasketComposition.Set
              ? source.setCode
              : null,
          skus:
            source.composition === BasketComposition.List
              ? source.skuIds.length
              : null,
        },
      },
      tx,
    );
    return this.refresh(tx, basketId, actor);
  }

  /**
   * Пересобирает версию из справочника, если состав, цены или продажи изменились. Для корзины
   * «из файла» ничего не делает. Пустой набор или список версию не меняет: сбор пойдёт по
   * последней собранной версии, а если её нет — не начнётся (`BASKET_NO_ACTIVE_VERSION`).
   * `actor = null` — сборку запустил планировщик.
   */
  async refresh(
    tx: DbExecutor,
    basketId: string,
    actor: ActorContext | null,
  ): Promise<RefreshOutcome | null> {
    const basket = await this.repository.source(tx, basketId);
    if (basket === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    if (basket.composition === BasketComposition.File) {
      return null;
    }
    const desired = await this.desired(tx, basket);
    const active = await this.repository.activeComposition(tx, basketId);
    if (desired.skus.length === 0) {
      return { versionId: active?.versionId ?? null, changed: false };
    }
    const next = buildComposition(desired.skus, desired.prices);
    if (
      active !== undefined &&
      compositionSignature(active) === compositionSignature(next)
    ) {
      return { versionId: active.versionId, changed: false };
    }
    const now = this.clock.now();
    const versionId = await this.writer.activate(tx, {
      basketId,
      composition: next,
      validFrom: formatLocalDate(localDateOf(now, this.config.get('APP_TZ'))),
      actorId: actor?.actorId ?? null,
      now,
    });
    const diff = compositionDiff(
      active?.items.map((item) => item.skuId) ?? [],
      next.items.map((item) => item.skuId),
    );
    await this.audit.record(
      {
        actor,
        entity: AuditEntity.BasketVersions,
        entityId: versionId,
        action: AuditAction.Create,
        diff: {
          basket_id: basketId,
          source: basket.composition,
          set_code: basket.setCode,
          skus: next.items.length,
          added: diff.added,
          removed: diff.removed,
          previous_version_id: active?.versionId ?? null,
        },
      },
      tx,
    );
    return { versionId, changed: true };
  }

  private async desired(
    executor: DbExecutor,
    basket: {
      id: string;
      composition: BasketComposition;
      setCode: SkuSet | null;
    },
  ): Promise<DesiredComposition> {
    const refs =
      basket.composition === BasketComposition.Set && basket.setCode !== null
        ? await this.repository.skusOfSet(executor, basket.setCode)
        : await this.repository.skusOfBasket(executor, basket.id);
    return this.enrich(executor, refs);
  }

  private async enrich(
    executor: DbExecutor,
    refs: readonly Pick<DesiredSku, 'skuId' | 'skuCode' | 'skuName'>[],
  ): Promise<DesiredComposition> {
    const ids = refs.map((ref) => ref.skuId);
    const [sales, prices] = await Promise.all([
      this.repository.sales(executor, ids),
      this.repository.storePrices(executor, ids),
    ]);
    return {
      skus: refs.map((ref) => ({
        ...ref,
        salesQty: sales.get(ref.skuId)?.salesQty ?? null,
        purchasePrice: sales.get(ref.skuId)?.purchasePrice ?? null,
      })),
      prices,
    };
  }
}
