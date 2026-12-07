import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { BasketsService } from '../baskets/baskets.service';
import { compareVersions } from './comparison/version-comparison';
import type {
  BasketVersion,
  BasketVersionDetail,
  ListVersionItemsQuery,
  ListVersionsQuery,
} from './dto/basket-version.dto';
import type { BasketVersionComparison } from './dto/version-comparison.dto';
import {
  toBasketVersion,
  toVersionItem,
  toVersionRef,
} from './basket-versions.mapper';
import {
  BasketVersionsRepository,
  type VersionRecord,
} from './basket-versions.repository';

/**
 * Версии корзины (BE-2.05): история, состав, сравнение. Закуп и объём продаж в ответах —
 * только для права `purchase_price.view` (их вырезает глобальный CommercialFieldsInterceptor).
 */
@Injectable()
export class BasketVersionsService {
  constructor(
    private readonly repository: BasketVersionsRepository,
    private readonly baskets: BasketsService,
  ) {}

  async list(
    basketId: string,
    query: ListVersionsQuery,
  ): Promise<Paginated<BasketVersion>> {
    await this.baskets.require(basketId);
    const { rows, total } = await this.repository.list(
      basketId,
      query.page_size,
      toPaginationOffset(query),
    );
    return {
      items: rows.map(toBasketVersion),
      meta: toPaginationMeta(query, total),
    };
  }

  async get(
    basketId: string,
    versionId: string,
    query: ListVersionItemsQuery,
  ): Promise<BasketVersionDetail> {
    const record = await this.require(basketId, versionId);
    const { rows, total } = await this.repository.pageItems(
      versionId,
      query.q,
      query.page_size,
      toPaginationOffset(query),
    );
    return {
      version: toBasketVersion(record),
      items: rows.map(toVersionItem),
      meta: toPaginationMeta(query, total),
    };
  }

  async compare(
    basketId: string,
    fromId: string,
    toId: string,
  ): Promise<BasketVersionComparison> {
    const [from, to] = await Promise.all([
      this.require(basketId, fromId),
      this.require(basketId, toId),
    ]);
    const [before, after] = await Promise.all([
      this.repository.items(fromId),
      this.repository.items(toId),
    ]);
    return {
      from_version: toVersionRef(from.version),
      to_version: toVersionRef(to.version),
      ...compareVersions(before, after),
    };
  }

  private async require(
    basketId: string,
    versionId: string,
  ): Promise<VersionRecord> {
    const record = await this.repository.find(basketId, versionId);
    if (record === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    return record;
  }
}
