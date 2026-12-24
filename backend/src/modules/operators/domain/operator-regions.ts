import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { RegionScope } from '../../access/region-scope';

const REGION_IDS_FIELD = 'region_ids';

export interface OperatorRegionsInput {
  /** Новый полный список регионов из запроса. */
  requested: readonly string[];
  allRegions: boolean;
  /** Регионы оператора сейчас (у нового — пусто). */
  current: readonly string[];
  /** Все действующие регионы справочника. */
  active: readonly string[];
  /** Зона видимости сотрудника, который меняет. */
  scope: RegionScope;
}

function invalidRegions(code: string, message: string): DomainException {
  return new DomainException(ErrorCode.VALIDATION_FAILED, {
    fields: [{ path: REGION_IDS_FIELD, code, message }],
  });
}

/**
 * Итоговые регионы оператора. Менеджер распоряжается только своими регионами: чужие
 * регионы оператора он не добавляет и не убирает (403). Архивные регионы уходят из списка
 * сами. Нет ни одного или регион неизвестен — 422.
 */
export function resolveOperatorRegions(input: OperatorRegionsInput): string[] {
  const { requested, allRegions, current, active, scope } = input;
  if (allRegions) {
    active.forEach((regionId) => {
      scope.assertRegion(regionId);
    });
    return [...active];
  }
  if (requested.length === 0) {
    throw invalidRegions('too_small', 'At least one region is required');
  }
  if (requested.some((id) => !active.includes(id))) {
    throw invalidRegions('invalid_value', 'Unknown or archived region');
  }
  const added = requested.filter((id) => !current.includes(id));
  const removed = current.filter(
    (id) => !requested.includes(id) && active.includes(id),
  );
  [...added, ...removed].forEach((regionId) => {
    scope.assertRegion(regionId);
  });
  return [...requested];
}

export interface ReturnedRegionsInput extends OperatorRegionsInput {
  /** Был ли у оператора признак «Все регионы» до архива. */
  currentAllRegions: boolean;
}

/**
 * Регионы оператора, которого возвращают из архива через «Добавить оператора». Берутся регионы
 * из формы (`requested` уже проверен), но чужие для менеджера регионы и «Все регионы» остаются
 * за оператором: форма их не показывает, и менеджер не должен снять их незаметно для себя.
 */
export function regionsOfReturned(input: ReturnedRegionsInput): {
  allRegions: boolean;
  regionIds: string[];
} {
  const { requested, current, active, scope } = input;
  if (input.allRegions || (input.currentAllRegions && !scope.allRegions)) {
    return { allRegions: true, regionIds: [...active] };
  }
  const foreign = current.filter(
    (id) => active.includes(id) && !scope.includes(id),
  );
  return {
    allRegions: false,
    regionIds: [...new Set([...requested, ...foreign])],
  };
}
