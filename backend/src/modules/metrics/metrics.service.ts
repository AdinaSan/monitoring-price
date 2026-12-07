import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { fieldError, validationFailed } from '../../common/errors/field-errors';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import {
  STANDARD_METRICS,
  type StandardMetric,
  standardMetric,
} from './defaults/standard-metrics';
import type { CreateMetric, Metric, UpdateMetric } from './dto/metric.dto';
import { compileOrThrow } from './formula-check';
import type { CompiledFormula } from './formula';
import {
  type MetricEditable,
  metricDiff,
  metricView,
  storedValues,
} from './metric-view';
import { type MetricRecord, MetricsRepository } from './metrics.repository';

/** Причины 409 `CONFLICT` справочника метрик. */
export enum MetricConflict {
  NotStandard = 'not_standard',
  StandardMetric = 'standard_metric',
}

type AuditDiff = Record<string, { old: unknown; new: unknown }>;

/** Метрика и её разобранная формула. */
export interface ActiveMetric {
  metric: Metric;
  formula: CompiledFormula;
}

/**
 * Справочник метрик (BE-5.17, Q-48): стандартные метрики из кода с правками офиса и свои метрики.
 * Каждая формула проверяется при сохранении; смена формулы повышает версию. Правки — в журнал аудита.
 */
@Injectable()
export class MetricsService {
  constructor(
    private readonly repository: MetricsRepository,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(executor?: DbExecutor): Promise<Metric[]> {
    const rows = await this.repository.list(executor);
    const byCode = new Map(rows.map((row) => [row.code, row]));
    const standard = STANDARD_METRICS.map((def) =>
      metricView(def, byCode.get(def.code)),
    );
    const custom = rows
      .filter((row) => !row.isStandard && row.archivedAt === null)
      .map((row) => metricView(undefined, row));
    return [...standard, ...custom];
  }

  /** Действующие метрики с разобранными формулами — для расчётов (BE-5.18). */
  async active(executor?: DbExecutor): Promise<Map<string, ActiveMetric>> {
    const metrics = await this.list(executor);
    return new Map(
      metrics.map((metric) => [
        metric.code,
        { metric, formula: compileOrThrow(metric.formula) },
      ]),
    );
  }

  async create(request: CreateMetric, actor: ActorContext): Promise<Metric> {
    compileOrThrow(request.formula);
    return this.repository.transaction(async (tx) => {
      const taken =
        standardMetric(request.code) ??
        (await this.repository.findForUpdate(tx, request.code));
      if (taken !== undefined) {
        throw new DomainException(ErrorCode.METRIC_CODE_TAKEN, {
          code: request.code,
        });
      }
      const { code, ...editable } = request;
      const row = await this.repository.insert(
        tx,
        { ...storedValues(undefined, code, editable), version: 1 },
        this.stamp(actor),
      );
      await this.record(tx, actor, row.id, AuditAction.Create, {
        code: { old: null, new: code },
      });
      return metricView(undefined, row);
    });
  }

  update(
    code: string,
    request: UpdateMetric,
    actor: ActorContext,
  ): Promise<Metric> {
    return this.edit(code, actor, (def, current) => {
      if (
        def !== undefined &&
        request.level !== undefined &&
        request.level !== current.level
      ) {
        throw validationFailed([
          fieldError(
            'level',
            'Standard metric level cannot change',
            'standard_level_fixed',
          ),
        ]);
      }
      return {
        name: request.name ?? current.name,
        formula: request.formula ?? current.formula,
        format: request.format ?? current.format,
        decimals: request.decimals ?? current.decimals,
        level: request.level ?? current.level,
      };
    });
  }

  /** Стандартную метрику — к значениям из ТЗ. */
  reset(code: string, actor: ActorContext): Promise<Metric> {
    return this.edit(code, actor, (def) => {
      if (def === undefined) {
        throw new DomainException(ErrorCode.CONFLICT, {
          reason: MetricConflict.NotStandard,
        });
      }
      const { name, formula, format, decimals, level } = def;
      return { name: { ...name }, formula, format, decimals, level };
    });
  }

  /** Удалить свою метрику (в архив: код остаётся занятым). */
  async remove(code: string, actor: ActorContext): Promise<void> {
    if (standardMetric(code) !== undefined) {
      throw new DomainException(ErrorCode.CONFLICT, {
        reason: MetricConflict.StandardMetric,
      });
    }
    await this.repository.transaction(async (tx) => {
      const row = alive(await this.repository.findForUpdate(tx, code));
      const stamp = this.stamp(actor);
      await this.repository.update(
        tx,
        row.id,
        { archivedAt: stamp.now },
        stamp,
      );
      await this.record(tx, actor, row.id, AuditAction.Archive, {
        code: { old: code, new: null },
      });
    });
  }

  private edit(
    code: string,
    actor: ActorContext,
    next: (
      def: StandardMetric | undefined,
      current: MetricEditable,
    ) => MetricEditable,
  ): Promise<Metric> {
    const def = standardMetric(code);
    return this.repository.transaction(async (tx) => {
      const found = await this.repository.findForUpdate(tx, code);
      const row = def === undefined ? alive(found) : found;
      const before = metricView(def, row);
      const after = next(def, before);
      const diff = metricDiff(before, after);
      if (Object.keys(diff).length === 0) return before;
      if (diff.formula !== undefined) compileOrThrow(after.formula);
      const version = before.version + (diff.formula === undefined ? 0 : 1);
      const values = { ...storedValues(def, code, after), version };
      const stamp = this.stamp(actor);
      const saved = row
        ? await this.repository.update(tx, row.id, values, stamp)
        : await this.repository.insert(tx, values, stamp);
      await this.record(tx, actor, saved.id, AuditAction.Update, diff);
      return metricView(def, saved);
    });
  }

  private stamp(actor: ActorContext) {
    return { actorId: actor.actorId, now: this.clock.now() };
  }

  private record(
    tx: DbExecutor,
    actor: ActorContext,
    entityId: string,
    action: AuditAction,
    diff: AuditDiff,
  ): Promise<void> {
    return this.audit.record(
      { actor, entity: AuditEntity.Metrics, entityId, action, diff },
      tx,
    );
  }
}

function alive(row: MetricRecord | undefined): MetricRecord {
  if (row === undefined || row.archivedAt !== null) {
    throw new DomainException(ErrorCode.NOT_FOUND);
  }
  return row;
}
