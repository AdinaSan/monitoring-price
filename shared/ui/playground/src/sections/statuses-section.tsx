import {
  CountBadge,
  MARKET_STATUSES,
  SKU_STATUSES,
  StatusTag,
  type StatusTagStatus,
} from "../../../src";
import { useLocale } from "../locale-context";
import type { Strings } from "../strings";
import { Caption, Row, Section } from "../section";

const LABEL_KEY: Record<StatusTagStatus, keyof Strings> = {
  "not-started": "notStarted",
  "in-progress": "inProgress",
  collected: "collected",
  rework: "rework",
  approved: "approved",
  unchecked: "notMarked",
  checked: "officeChecked",
  warning: "attention",
  error: "error",
  promo: "promo",
  variant: "oos",
  "office-edit": "officeEdit",
};

function label(t: Strings, status: StatusTagStatus): string {
  const value = t[LABEL_KEY[status]];
  return typeof value === "string" ? value : status;
}

export function StatusesSection() {
  const { t } = useLocale();
  const COUNTS = [3, 12, 128];
  return (
    <Section id="statuses" title={t.statuses}>
      <div className="flex flex-col gap-2">
        <Caption>{t.store}</Caption>
        <Row>
          {MARKET_STATUSES.map((status) => (
            <StatusTag key={status} status={status}>
              {label(t, status)}
            </StatusTag>
          ))}
        </Row>
      </div>
      <div className="flex flex-col gap-2">
        <Caption>SKU</Caption>
        <Row>
          {SKU_STATUSES.map((status) => (
            <StatusTag key={status} status={status}>
              {label(t, status)}
            </StatusTag>
          ))}
        </Row>
      </div>
      <Row>
        {COUNTS.map((count) => (
          <CountBadge key={count}>{count}</CountBadge>
        ))}
      </Row>
    </Section>
  );
}
