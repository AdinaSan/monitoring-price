import type { AccessEvent, Operator, Region } from "../types";
import { MOCK_REGIONS } from "./seed";

/** Запись оператора в памяти мока: данные API, журнал доступа и (пока не выдана повторно) ссылка. */
export interface MockOperatorRecord {
  operator: Operator;
  /** Журнал доступа, новые записи первыми. */
  events: AccessEvent[];
}

const FIRST_ID = 100;
const SEED_CREATED_AT = "2026-10-01T06:00:00.000Z";
const SEED_UPDATED_AT = "2026-12-01T11:12:00.000Z";
const LINK_VALID_UNTIL = "2026-12-30T10:00:00.000Z";
const LINK_EXPIRED_AT = "2026-11-10T10:00:00.000Z";

type Access = Operator["access"];

interface SeedRow {
  name: string;
  phone: string;
  regionIndex: number;
  access: Access;
  language?: Operator["language"];
}

/** Индексы в `MOCK_REGIONS`: Ташкент, Самарканд, Фергана, Бухара. */
const REGION_SLOTS = [0, 1, 2, 5] as const;

function pickRegion(slot: number): Region {
  const region = MOCK_REGIONS[REGION_SLOTS[slot] ?? 0];
  if (!region) throw new Error("В сиде мока нет региона");
  return region;
}

const ROWS: readonly SeedRow[] = [
  { name: "Азиз Каримов", phone: "+998901110001", regionIndex: 0, access: "linked" },
  { name: "Дилноза Юсупова", phone: "+998901110002", regionIndex: 0, access: "linked" },
  { name: "Шахзод Рахимов", phone: "+998901110003", regionIndex: 1, access: "awaiting_activation" },
  { name: "Нодира Ахмедова", phone: "+998901110004", regionIndex: 0, access: "no_invitation" },
  { name: "Жасур Эргашев", phone: "+998901110005", regionIndex: 2, access: "unlinked" },
  { name: "Мадина Хасанова", phone: "+998901110006", regionIndex: 1, access: "linked" },
  { name: "Сардор Алимов", phone: "+998901110007", regionIndex: 3, access: "awaiting_activation" },
  { name: "Феруза Исмоилова", phone: "+998901110008", regionIndex: 0, access: "linked" },
  { name: "Бобур Мирзаев", phone: "+998901110009", regionIndex: 2, access: "linked" },
  { name: "Зарина Холматова", phone: "+998901110010", regionIndex: 0, access: "linked" },
  { name: "Улугбек Саттаров", phone: "+998901110011", regionIndex: 1, access: "linked" },
  { name: "Камола Турдиева", phone: "+998901110012", regionIndex: 0, access: "linked" },
  { name: "Ильхом Бекмуратов", phone: "+998901110013", regionIndex: 3, access: "linked" },
  { name: "Гавхар Рустамова", phone: "+998901110014", regionIndex: 0, access: "linked" },
  { name: "Отабек Жураев", phone: "+998901110015", regionIndex: 2, access: "linked" },
  { name: "Лайло Абдуллаева", phone: "+998901110016", regionIndex: 0, access: "linked" },
  { name: "Тимур Каюмов", phone: "+998901110017", regionIndex: 1, access: "linked" },
  { name: "Рано Усманова", phone: "+998901110018", regionIndex: 0, access: "linked" },
  { name: "Достон Нематов", phone: "+998901110019", regionIndex: 0, access: "linked" },
  { name: "Мухаббат Расулова", phone: "+998901110020", regionIndex: 3, access: "linked" },
  { name: "Фаррух Хакимов", phone: "+998901110021", regionIndex: 0, access: "unlinked" },
  { name: "Шерзод Умаров", phone: "+998901110022", regionIndex: 0, access: "linked" },
  { name: "Нигора Салимова", phone: "+998901110023", regionIndex: 1, access: "linked" },
];

function operatorId(n: number): string {
  return `0194a1b2-7c3d-7e8f-9a0b-${String(900_000_000 + n).padStart(12, "0")}`;
}

/** Id оператора сида по месту в списке (0 — Азиз Каримов). */
export const mockOperatorId = (index: number): string => operatorId(FIRST_ID + index);

function invitationFor(n: number, access: Access): Operator["invitation"] {
  const base: NonNullable<Operator["invitation"]> = {
    id: operatorId(n + 1000),
    status: "active",
    created_at: SEED_CREATED_AT,
    expires_at: LINK_VALID_UNTIL,
    used_at: null,
  };
  if (access === "awaiting_activation") return base;
  if (access === "no_invitation") {
    return { ...base, status: "expired", expires_at: LINK_EXPIRED_AT };
  }
  if (access === "linked") return { ...base, status: "used", used_at: SEED_UPDATED_AT };
  return { ...base, status: "revoked" };
}

function statusOf(access: Access): Operator["status"] {
  if (access === "linked") return "active";
  return access === "unlinked" ? "disabled" : "invited";
}

function seedEvents(n: number, operator: Operator): AccessEvent[] {
  const created: AccessEvent = {
    id: operatorId(n + 2000),
    created_at: SEED_CREATED_AT,
    event: "invite_created",
    actor: { id: "0194a1b2-7c3d-7e8f-9a0b-000000000004", full_name: "Малика Турсунова" },
    telegram_id: null,
    phone: null,
    invitation_id: operator.invitation?.id ?? null,
    details: null,
  };
  const extra: AccessEvent[] = [];
  if (operator.access === "linked") {
    extra.push({
      ...created,
      id: operatorId(n + 3000),
      created_at: SEED_UPDATED_AT,
      event: "activated",
      actor: null,
      telegram_id: operator.telegram_id,
      phone: operator.phone,
    });
  }
  if (operator.access === "no_invitation") {
    extra.push({
      ...created,
      id: operatorId(n + 3000),
      created_at: LINK_EXPIRED_AT,
      event: "phone_mismatch",
      actor: null,
      telegram_id: 555_000_111,
      phone: "+998935551234",
    });
  }
  if (operator.access === "unlinked") {
    extra.push({
      ...created,
      id: operatorId(n + 3000),
      created_at: SEED_UPDATED_AT,
      event: "access_disabled",
      details: { sessions_revoked: 1, released_task_id: null },
    });
  }
  return [...extra, created].reverse().sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Операторы мока: все состояния колонки «Доступ»; 23 записи — чтобы проверить постраничный вывод. */
export function seedOperators(): MockOperatorRecord[] {
  return ROWS.map((row, index) => {
    const n = FIRST_ID + index;
    const region = pickRegion(row.regionIndex);
    const operator: Operator = {
      id: operatorId(n),
      full_name: row.name,
      phone: row.phone,
      regions: [region],
      all_regions: false,
      language: row.language ?? "ru",
      status: statusOf(row.access),
      access: row.access,
      telegram_id: row.access === "linked" || row.access === "unlinked" ? 700_000 + n : null,
      invitation: invitationFor(n, row.access),
      last_login_at: row.access === "linked" ? "2026-12-06T08:40:00.000Z" : null,
      created_at: SEED_CREATED_AT,
      updated_at: SEED_UPDATED_AT,
    };
    return { operator, events: seedEvents(n, operator) };
  });
}
