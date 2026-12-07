import {
  Avatar,
  GroupList,
  GroupListItem,
  GroupListTitle,
  IconButton,
  ProgressBar,
  StatusTag,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TimerRing,
  appIcons,
} from "../../../src";
import { useLocale } from "../locale-context";
import { Row, Section } from "../section";

const ROWS = [
  {
    name: "Молоко 2,5% 1 л",
    sap: "100234",
    price: "12 900",
    last: "12 500",
    delta: "+3,2%",
    up: true,
  },
  {
    name: "Хлеб «Бородинский» 400 г",
    sap: "100871",
    price: "6 400",
    last: "6 900",
    delta: "−7,2%",
    up: false,
  },
];

export function DataSection() {
  const { t } = useLocale();
  return (
    <Section id="data" title={t.data}>
      <Row>
        <Avatar name="Азиз Каримов" size="sm" />
        <Avatar name="Малика Турсунова" />
        <Avatar name="Дилноза Юсупова" size="lg" />
        <Avatar name="Отабек Рашидов" inactive />
        <TimerRing value={0.66} label="2ч" aria-label={t.timer} />
        <TimerRing value={0.08} label="14м" warn aria-label={t.timer} />
      </Row>
      <ProgressBar value={38} max={100} label={t.of(38, 100)} />
      <div>
        <GroupListTitle>{t.info}</GroupListTitle>
        <GroupList>
          <GroupListItem icon={appIcons.store} title="Сеть Б · Юнусабад" meta={t.store} />
          <GroupListItem
            icon={appIcons.basket}
            title="KVI"
            meta={t.wave}
            value={<StatusTag status="in-progress">{t.inProgress}</StatusTag>}
          />
          <GroupListItem
            icon={appIcons.user}
            title="Азиз Каримов"
            meta={t.operator}
            actions={
              <>
                <IconButton icon={appIcons.edit} label={t.edit} size="sm" />
                <IconButton
                  icon={appIcons.delete}
                  label={t.delete}
                  size="sm"
                  variant="destructive"
                />
              </>
            }
          />
          <GroupListItem asChild title={t.review} chevron>
            <a href="#data" />
          </GroupListItem>
        </GroupList>
      </div>
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.name}</TableHead>
              <TableHead numeric>{t.shelf}</TableHead>
              <TableHead numeric>{t.last}</TableHead>
              <TableHead numeric>±%</TableHead>
              <TableHead>{t.statuses}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ROWS.map((row, index) => (
              <TableRow key={row.sap} selected={index === 0}>
                <TableCell>
                  <span className="text-body-strong">{row.name}</span>
                  <span className="block text-label text-text-secondary tnum">SAP {row.sap}</span>
                </TableCell>
                <TableCell numeric>{row.price}</TableCell>
                <TableCell numeric className="text-text-secondary">
                  {row.last}
                </TableCell>
                <TableCell numeric className={row.up ? "text-delta-up" : "text-delta-down"}>
                  {row.delta}
                </TableCell>
                <TableCell>
                  <StatusTag status={row.up ? "warning" : "checked"}>
                    {row.up ? t.attention : t.officeChecked}
                  </StatusTag>
                </TableCell>
              </TableRow>
            ))}
            <TableRow inactive>
              <TableCell>Кефир 1% 900 г</TableCell>
              <TableCell numeric>—</TableCell>
              <TableCell numeric>8 200</TableCell>
              <TableCell numeric>—</TableCell>
              <TableCell>{t.oos}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </TableCard>
    </Section>
  );
}
