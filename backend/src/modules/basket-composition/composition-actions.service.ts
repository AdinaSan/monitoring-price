import { Injectable } from '@nestjs/common';
import { BasketComposition } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import type { DbExecutor } from '../../database/database.types';
import { CompositionRepository } from './composition.repository';
import {
  type CompositionSource,
  CompositionService,
} from './composition.service';
import type { CompositionCounts } from './domain/composition';
import type {
  BasketChosenSkuList,
  BasketCompositionRequest,
  BasketCompositionState,
} from './dto/composition.dto';

type AnySource = CompositionSource | { composition: BasketComposition.File };

/** Запрос → источник состава; поля уже проверены схемой. */
export function toCompositionSource(
  request: BasketCompositionRequest,
): AnySource {
  if (
    request.composition === BasketComposition.Set &&
    request.set_code !== undefined
  ) {
    return { composition: BasketComposition.Set, setCode: request.set_code };
  }
  if (request.composition === BasketComposition.List) {
    return {
      composition: BasketComposition.List,
      skuIds: request.sku_ids ?? [],
    };
  }
  return { composition: BasketComposition.File };
}

export function toCountsDto(counts: CompositionCounts) {
  return {
    skus: counts.skus,
    without_price: counts.withoutPrice,
    without_sales: counts.withoutSales,
  };
}

/** Состав корзины для экранов админки: посмотреть, сменить источник, собрать сейчас. */
@Injectable()
export class CompositionActionsService {
  constructor(
    private readonly repository: CompositionRepository,
    private readonly composition: CompositionService,
  ) {}

  async state(basketId: string): Promise<BasketCompositionState> {
    const state = await this.composition.state(basketId);
    return {
      composition: state.composition,
      set_code: state.setCode,
      counts: state.counts === null ? null : toCountsDto(state.counts),
      pending:
        state.pending === null
          ? null
          : {
              added: state.pending.added,
              removed: state.pending.removed,
              values_changed: state.pending.valuesChanged,
            },
    };
  }

  /** Сколько SKU войдёт и чего им не хватает — до создания корзины. */
  async preview(request: BasketCompositionRequest) {
    const source = toCompositionSource(request);
    if (source.composition === BasketComposition.File) {
      return toCountsDto({ skus: 0, withoutPrice: 0, withoutSales: 0 });
    }
    await this.assertSkus(source);
    return toCountsDto(await this.composition.preview(source));
  }

  async change(
    basketId: string,
    request: BasketCompositionRequest,
    actor: ActorContext,
  ): Promise<BasketCompositionState> {
    const source = toCompositionSource(request);
    await this.assertSkus(source);
    await this.locked(basketId, (tx) =>
      this.composition.setSource(tx, basketId, source, actor),
    );
    return this.state(basketId);
  }

  /** Собрать версию из справочника сейчас, не дожидаясь сбора. */
  async refresh(
    basketId: string,
    actor: ActorContext,
  ): Promise<BasketCompositionState> {
    await this.locked(basketId, (tx) =>
      this.composition.refresh(tx, basketId, actor),
    );
    return this.state(basketId);
  }

  async chosenSkus(basketId: string): Promise<BasketChosenSkuList> {
    if (
      (await this.repository.source(this.repository.executor, basketId)) ===
      undefined
    ) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const rows = await this.repository.chosenSkus(basketId);
    return {
      items: rows.map((row) => ({
        id: row.id,
        code: row.code,
        name: row.name,
        archived: row.archivedAt !== null,
      })),
    };
  }

  /** 404 с `details.field = sku_ids`, если в списке есть неизвестный или архивный SKU. */
  async assertSkus(source: AnySource): Promise<void> {
    if (source.composition !== BasketComposition.List) return;
    const active = new Set(await this.repository.activeSkuIds(source.skuIds));
    const missing = source.skuIds.filter((id) => !active.has(id));
    if (missing.length > 0) {
      throw new DomainException(ErrorCode.NOT_FOUND, {
        field: 'sku_ids',
        sku_ids: missing,
      });
    }
  }

  private locked<T>(
    basketId: string,
    work: (tx: DbExecutor) => Promise<T>,
  ): Promise<T> {
    return this.repository.transaction(async (tx) => {
      const basket = await this.repository.lock(tx, basketId);
      if (basket === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      if (basket.archivedAt !== null) {
        throw new DomainException(ErrorCode.BASKET_ARCHIVED);
      }
      return work(tx);
    });
  }
}
