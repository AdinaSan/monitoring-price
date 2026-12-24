import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  primaryKey,
  smallint,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { WaveStatus } from '../../common/enums';
import { createdAt, timestamptz } from './columns.helpers';
import { ISO_WEEK, sqlNumber, sqlText } from './constraints';
import { baseColumns, userRef } from './entity-columns';
import { waveCloseReasonEnum, waveStatusEnum } from './enums';
import { basketVersions } from './basket-versions';
import { baskets } from './baskets';
import { chains } from './stores';

/**
 * Волна — один сбор по корзине (ТЗ, разделы 3 и 9; BE-2.07); пользователю она показывается как
 * «сбор» с датами (Q-61). Создаётся по расписанию или вручную и ссылается на версию корзины —
 * так фиксируются веса SKU на старте. У корзины может быть несколько сборов в одну неделю и
 * одновременно: уникален момент старта. ISO-год и неделя старта — только признак для отчётов
 * и Excel (Q-07). Срок сбора — ends_at (Q-08).
 */
export const waves = pgTable(
  'waves',
  {
    ...baseColumns(),
    basketId: uuid()
      .notNull()
      .references(() => baskets.id, { onDelete: 'restrict' }),
    basketVersionId: uuid()
      .notNull()
      .references(() => basketVersions.id, { onDelete: 'restrict' }),
    /** ISO-год недели старта (на стыке лет может отличаться от календарного). */
    isoYear: smallint().notNull(),
    /** ISO-неделя старта, 1–53: колонка в Excel и ось недель в отчётах; сбор не определяет. */
    number: smallint().notNull(),
    startsAt: timestamptz().notNull(),
    /** Срок сбора: по нему «Не начат» → «Не собрано», «В работе» → автозавершение (Q-08). */
    endsAt: timestamptz().notNull(),
    /** Когда зафиксированы веса SKU и список конкурентов. */
    weightsFrozenAt: timestamptz().notNull(),
    status: waveStatusEnum().notNull().default(WaveStatus.Active),
    closedAt: timestamptz(),
    closeReason: waveCloseReasonEnum(),
    /** Менеджер, закрывший волну досрочно; null — закрыта по сроку. */
    closedBy: userRef('set null'),
  },
  (t) => [
    unique('waves_basket_start_uq').on(t.basketId, t.startsAt),
    index('waves_basket_week_idx').on(t.basketId, t.isoYear, t.number),
    index('waves_week_idx').on(t.isoYear, t.number),
    index('waves_status_ends_idx').on(t.status, t.endsAt),
    check('waves_period_chk', sql`${t.endsAt} > ${t.startsAt}`),
    check(
      'waves_number_chk',
      sql`${t.number} between ${sqlNumber(ISO_WEEK.min)} and ${sqlNumber(ISO_WEEK.max)}`,
    ),
    check(
      'waves_closed_chk',
      sql`(${t.status} = ${sqlText(WaveStatus.Closed)}) = (${t.closedAt} is not null) and (${t.closedAt} is null) = (${t.closeReason} is null)`,
    ),
  ],
);

/**
 * Конкуренты, зафиксированные на старте волны: последующие изменения корзины
 * на текущую волну не влияют (ТЗ, раздел 7, правило 5).
 */
export const waveCompetitors = pgTable(
  'wave_competitors',
  {
    waveId: uuid()
      .notNull()
      .references(() => waves.id, { onDelete: 'cascade' }),
    chainId: uuid()
      .notNull()
      .references(() => chains.id, { onDelete: 'restrict' }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.waveId, t.chainId] }),
    index('wave_competitors_chain_idx').on(t.chainId),
  ],
);
