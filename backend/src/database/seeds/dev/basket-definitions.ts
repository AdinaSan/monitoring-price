import { BasketFrequency, BasketVersionStatus } from '../../../common/enums';
import { FixtureSet, ISO_MONDAY } from './dev-seed.constants';

/** Версия корзины = лист Excel. */
export interface BasketVersionDefinition {
  readonly set: FixtureSet;
  readonly version: number;
  readonly status: BasketVersionStatus;
  /** Дата начала действия версии (ISO). */
  readonly validFrom: string;
}

export interface BasketDefinition {
  readonly code: string;
  readonly name: string;
  readonly description: string;
  readonly frequency: BasketFrequency;
  readonly startWeekday: number;
  /** От старых версий к новой; конкуренты и маркеты корзины — по последней. */
  readonly versions: readonly BasketVersionDefinition[];
}

/**
 * TODO(заказчик): частота и день старта в Excel не заданы. KVI — по примеру ТЗ §3
 * («еженедельно в понедельник»); для First Price взято то же, пока отдел ценообразования
 * не назовёт свои. Срок сбора — из параметров системы (Q-08).
 * Начало апрельской версии KVI — следующий день после периода объёма (29.03–07.04).
 */
export const BASKET_DEFINITIONS: readonly BasketDefinition[] = [
  {
    code: 'KVI',
    name: 'KVI',
    description:
      'Ключевые товары. Демо-данные из Excel «PI по корзинке» (апрель и 04.11.2026).',
    frequency: BasketFrequency.Week,
    startWeekday: ISO_MONDAY,
    versions: [
      {
        set: FixtureSet.KviArchive,
        version: 1,
        status: BasketVersionStatus.Superseded,
        validFrom: '2026-04-08',
      },
      {
        set: FixtureSet.Kvi,
        version: 2,
        status: BasketVersionStatus.Active,
        validFrom: '2026-11-04',
      },
    ],
  },
  {
    code: 'FIRST_PRICE',
    name: 'First Price',
    description:
      'Первые цены, Ташкент. Демо-данные из Excel «First Price 12.11.2026».',
    frequency: BasketFrequency.Week,
    startWeekday: ISO_MONDAY,
    versions: [
      {
        set: FixtureSet.FirstPrice,
        version: 1,
        status: BasketVersionStatus.Active,
        validFrom: '2026-11-12',
      },
    ],
  },
];

export function lastVersionOf(
  definition: BasketDefinition,
): BasketVersionDefinition {
  const last = definition.versions.at(-1);
  if (last === undefined) {
    throw new Error(`basket ${definition.code} has no versions`);
  }
  return last;
}
