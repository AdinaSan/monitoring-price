import { Injectable } from '@nestjs/common';
import { SystemParameterKey } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import type { SystemParameter } from './dto/parameter.dto';
import { PARAMETER_DEFAULTS } from './parameter-definitions';
import { PARAMETER_LESS_THAN, PARAMETER_METADATA } from './parameter-metadata';
import {
  findParameterViolation,
  ParameterViolation,
} from './parameter-validation';
import { ParametersRepository } from './parameters.repository';
import { ParametersService } from './parameters.service';

type ParameterValue = number | boolean | string;

interface Stored {
  value: unknown;
  updatedAt: Date;
  author: { id: string; full_name: string } | null;
}

function isParameterValue(value: unknown): value is ParameterValue {
  return (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'string'
  );
}

/**
 * Экран «Параметры» (BE-2.10): список с описанием и изменение значения суперадмином.
 * Значение проверяется по типу и диапазону из `PARAMETER_METADATA`, запись и аудит — в одной
 * транзакции, после неё сбрасывается кэш `ParametersService` (в других процессах — в течение
 * `PARAMETERS_CACHE_TTL_MS`).
 */
@Injectable()
export class ParametersAdminService {
  constructor(
    private readonly repository: ParametersRepository,
    private readonly parameters: ParametersService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(): Promise<SystemParameter[]> {
    const stored = await this.loadStored();
    return Object.values(SystemParameterKey).map((key) =>
      this.present(key, stored.get(key)),
    );
  }

  async update(
    key: SystemParameterKey,
    value: ParameterValue,
    actor: ActorContext,
  ): Promise<SystemParameter> {
    const definition = PARAMETER_DEFAULTS.get(key);
    if (!definition) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const metadata = PARAMETER_METADATA[key];
    const violation =
      findParameterViolation(definition.valueType, metadata, value) ??
      (await this.findRelationViolation(key, value));
    if (violation !== null) {
      throw new DomainException(ErrorCode.PARAMETER_VALUE_INVALID, {
        key,
        reason: violation,
        value_type: definition.valueType,
        min: metadata.min,
        max: metadata.max,
      });
    }
    const stored = await this.loadStored();
    const previous = this.currentValue(key, stored.get(key));
    if (previous !== value) {
      await this.repository.transaction(async (tx) => {
        await this.repository.upsert(
          key,
          definition.valueType,
          value,
          actor.actorId,
          this.clock.now(),
          tx,
        );
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.SystemParameters,
            entityId: null,
            action: AuditAction.Update,
            diff: { key, value: { old: previous, new: value } },
          },
          tx,
        );
      });
      this.parameters.invalidate();
    }
    return this.present(key, (await this.loadStored()).get(key));
  }

  /** Связанные параметры: «напоминание» строго меньше «таймаута» — проверка в обе стороны. */
  private async findRelationViolation(
    key: SystemParameterKey,
    value: ParameterValue,
  ): Promise<ParameterViolation | null> {
    const stored = await this.loadStored();
    for (const [smaller, larger] of PARAMETER_LESS_THAN) {
      if (key !== smaller && key !== larger) {
        continue;
      }
      const other = key === smaller ? larger : smaller;
      const otherValue = this.currentValue(other, stored.get(other));
      if (typeof value !== 'number' || typeof otherValue !== 'number') {
        continue;
      }
      const ok = key === smaller ? value < otherValue : otherValue < value;
      if (!ok) {
        return ParameterViolation.Relation;
      }
    }
    return null;
  }

  private async loadStored(): Promise<Map<string, Stored>> {
    const rows = await this.repository.findAllDetailed();
    return new Map(
      rows.map((row) => [
        row.key,
        {
          value: row.value,
          updatedAt: row.updatedAt,
          author:
            row.authorId === null || row.authorName === null
              ? null
              : { id: row.authorId, full_name: row.authorName },
        },
      ]),
    );
  }

  private currentValue(
    key: SystemParameterKey,
    stored?: Stored,
  ): ParameterValue {
    const fallback = PARAMETER_DEFAULTS.get(key);
    if (stored !== undefined && isParameterValue(stored.value)) {
      return stored.value;
    }
    if (!fallback) {
      throw new Error(`System parameter ${key} has no default`);
    }
    return fallback.value;
  }

  private present(key: SystemParameterKey, stored?: Stored): SystemParameter {
    const definition = PARAMETER_DEFAULTS.get(key);
    if (!definition) {
      throw new Error(`System parameter ${key} has no default`);
    }
    const metadata = PARAMETER_METADATA[key];
    const value = this.currentValue(key, stored);
    return {
      key,
      group: metadata.group,
      label: metadata.label,
      description: metadata.description.ru,
      description_uz: metadata.description.uz,
      description_en: metadata.description.en,
      value_type: definition.valueType,
      value,
      default_value: definition.value,
      is_default: value === definition.value,
      unit: metadata.unit,
      min: metadata.min,
      max: metadata.max,
      format: metadata.format,
      updated_at: stored?.updatedAt.toISOString() ?? null,
      updated_by: stored?.author ?? null,
    };
  }
}
