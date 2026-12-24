import { Injectable } from '@nestjs/common';
import type { ActorContext } from '../../../common/http/actor-context';
import type { DbExecutor } from '../../../database/database.types';
import type { AuditDiff } from '../../audit/audit-diff';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import type { CreateChainRequest } from './dto/chain.dto';
import { ChainsRepository } from './chains.repository';

/**
 * Единственное место, где создаётся конкурент: `POST /chains`, `POST /competitors` и загрузка
 * xlsx. Занятое название — нарушение `chains_name_active_uq`, его переводит вызывающий.
 */
@Injectable()
export class ChainCreator {
  constructor(
    private readonly repository: ChainsRepository,
    private readonly audit: AuditService,
  ) {}

  async create(
    chain: Pick<CreateChainRequest, 'name' | 'kind' | 'prices_differ'>,
    actor: ActorContext,
    tx: DbExecutor,
    context: AuditDiff = {},
  ): Promise<string> {
    const pricesDiffer = chain.prices_differ ?? false;
    const id = await this.repository.insert(
      {
        name: chain.name,
        kind: chain.kind,
        pricesDiffer,
        updatedBy: actor.actorId,
      },
      tx,
    );
    await this.audit.record(
      {
        actor,
        entity: AuditEntity.Chains,
        entityId: id,
        action: AuditAction.Create,
        diff: {
          name: chain.name,
          kind: chain.kind,
          prices_differ: pricesDiffer,
          ...context,
        },
      },
      tx,
    );
    return id;
  }
}
