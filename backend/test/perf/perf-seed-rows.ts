import { type SQL, sql } from 'drizzle-orm';
import {
  ChangeSource,
  LockReleaseReason,
  MarketStatus,
  RowAvailability,
  RowEventAction,
  RowStatus,
  RowWarning,
} from '../../src/common/enums';
import type { PerfVolumes } from './perf-volumes';

/** Каждая 10-я отмеченная строка — «Нет в наличии», каждая 25-я собранная — «Внимание». */
const OOS_EVERY = 10;
const ATTENTION_EVERY = 25;
/** Цена конкурента — 90…110 % нашей. */
const PRICE_BASE_PERCENT = 90;
const PRICE_SPREAD_PERCENT = 21;
const PHOTO_SIZE_BYTES = 150_000;
/** Версии строки: 1 — сгенерирована, 2 — внесена оператором, 3 — принята офисом. */
const VERSION_ENTERED = 2;
const VERSION_CHECKED = 3;

const txt = (value: string) => sql.raw(`'${value}'`);
/** Числа — литералами: у параметров в выражениях insert … select PostgreSQL не выводит тип. */
const num = (value: number) => sql.raw(String(value));

/**
 * Строки заданий, история, визиты и фото — SQL insert … select по уже созданным заданиям.
 * Утверждённые маркеты: строки «Проверено офисом»; собранные: «Внесено» (часть — «Внимание»);
 * в работе: внесена каждая вторая строка, блокировка активна до +6 ч от старта волны.
 */
export function seedRowsSql(volumes: PerfVolumes, reviewerId: string): SQL[] {
  const photoStep = Math.max(
    1,
    Math.floor(volumes.basketSize / volumes.photosPerTask),
  );
  const approved = txt(MarketStatus.Approved);
  const collected = txt(MarketStatus.Collected);
  const inProgress = txt(MarketStatus.InProgress);
  const reviewer = sql`${reviewerId}::uuid`;
  return [
    sql`
      insert into task_rows (task_id, basket_item_id, sku_id, store_id, status, availability,
        shelf_price, warnings, entered_by, entered_at, reviewed_by, reviewed_at, version, created_at)
      select t.id, bi.id, bi.sku_id, t.store_id,
        (case when not m.marked then ${txt(RowStatus.NotMarked)}
              when t.status = ${approved} then ${txt(RowStatus.OfficeChecked)}
              when t.status = ${collected} and m.h % ${num(ATTENTION_EVERY)} = 1 then ${txt(RowStatus.Attention)}
              else ${txt(RowStatus.Entered)} end)::row_status,
        (case when not m.marked then null
              when m.h % ${num(OOS_EVERY)} = 0 then ${txt(RowAvailability.OutOfStock)}
              else ${txt(RowAvailability.InStock)} end)::row_availability,
        case when m.marked and m.h % ${num(OOS_EVERY)} <> 0
             then round(bi.our_price * (${num(PRICE_BASE_PERCENT)} + m.h % ${num(PRICE_SPREAD_PERCENT)}) / 100.0)::int end,
        case when t.status = ${collected} and m.h % ${num(ATTENTION_EVERY)} = 1
             then array[${txt(RowWarning.PriceDeviation)}]::row_warning[] else '{}'::row_warning[] end,
        case when m.marked then t.operator_id end,
        case when m.marked then w.starts_at + interval '2 hours' + bi.sort_order * interval '10 seconds' end,
        case when t.status = ${approved} then ${reviewer} end,
        case when t.status = ${approved} then w.ends_at end,
        case when t.status = ${approved} then ${num(VERSION_CHECKED)}
             when m.marked then ${num(VERSION_ENTERED)} else 1 end,
        w.starts_at
      from tasks t
      join waves w on w.id = t.wave_id
      join basket_items bi on bi.version_id = w.basket_version_id
      cross join lateral (
        select abs(hashtext(t.id::text || bi.id::text)) as h,
          t.status in (${approved}, ${collected})
            or (t.status = ${inProgress} and bi.sort_order % 2 = 0) as marked
      ) m`,
    sql`
      insert into row_events (row_id, actor_id, action, source, new_value, row_version, created_at)
      select r.id, r.entered_by, ${txt(RowEventAction.Enter)}::row_event_action,
        ${txt(ChangeSource.MiniApp)}::change_source,
        jsonb_build_object('shelf_price', r.shelf_price, 'availability', r.availability),
        ${num(VERSION_ENTERED)}, r.entered_at
      from task_rows r where r.entered_by is not null`,
    sql`
      insert into row_events (row_id, actor_id, action, source, row_version, created_at)
      select r.id, r.reviewed_by, ${txt(RowEventAction.Accept)}::row_event_action,
        ${txt(ChangeSource.Admin)}::change_source, ${num(VERSION_CHECKED)}, r.reviewed_at
      from task_rows r where r.reviewed_by is not null`,
    sql`
      insert into task_locks (task_id, locked_by, locked_at, last_activity_at, expires_at,
        released_at, release_reason, created_at)
      select t.id, t.operator_id, t.started_at, t.started_at + interval '2 hours',
        t.started_at + interval '5 hours',
        case when t.status = ${inProgress} then null else t.collected_at end,
        case when t.status = ${inProgress} then null
             else ${txt(LockReleaseReason.Finished)}::lock_release_reason end,
        t.started_at
      from tasks t where t.started_at is not null`,
    sql`
      insert into photos (task_id, operator_id, file_key, mime_type, size_bytes, taken_at, created_at)
      select t.id, t.operator_id, 'perf/' || t.id || '/' || g || '.jpg', 'image/jpeg',
        ${num(PHOTO_SIZE_BYTES)}, t.started_at + g * interval '1 minute',
        t.started_at + g * interval '1 minute'
      from tasks t cross join generate_series(1, ${num(volumes.photosPerTask)}) g
      where t.started_at is not null`,
    sql`
      insert into row_photos (row_id, photo_id, created_at)
      select r.id, p.id, p.created_at
      from (select id, task_id, created_at,
              row_number() over (partition by task_id order by created_at) as n
            from photos) p
      join task_rows r on r.task_id = p.task_id
      join basket_items bi on bi.id = r.basket_item_id
        and bi.sort_order = (p.n - 1) * ${num(photoStep)}`,
  ];
}
