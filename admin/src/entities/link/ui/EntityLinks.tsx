import { Avatar } from "@pm/ui";
import { Link } from "react-router";
import {
  basketPath,
  competitorPath,
  operatorPath,
  reviewPath,
  ROUTES,
  skuPath,
} from "@/shared/config/routes";
import { useCanOpen } from "../model/use-can-open";
import { GuardedLink, type EntityLinkProps } from "./GuardedLink";

/** Имя оператора → его профиль. */
export function OperatorLink({
  operator,
  className,
}: {
  operator: { id: string; full_name: string };
  className?: string;
}) {
  return (
    <GuardedLink route={ROUTES.operator} to={operatorPath(operator.id)} className={className}>
      {operator.full_name}
    </GuardedLink>
  );
}

/**
 * Аватар оператора: нажатие мышью или пальцем открывает профиль. Рядом всегда есть имя-ссылка
 * (`OperatorLink`), поэтому для клавиатуры и скринридера вторую такую же ссылку не заводим.
 */
export function OperatorAvatarLink({ operator }: { operator: { id: string; full_name: string } }) {
  const avatar = <Avatar name={operator.full_name} />;
  if (!useCanOpen(ROUTES.operator)) return avatar;
  return (
    <Link to={operatorPath(operator.id)} aria-hidden tabIndex={-1} className="shrink-0">
      {avatar}
    </Link>
  );
}

/** Название или код корзины → страница корзины. */
export function BasketLink({ basketId, ...rest }: EntityLinkProps & { basketId: string }) {
  return <GuardedLink route={ROUTES.settingsBasket} to={basketPath(basketId)} {...rest} />;
}

interface MarketReviewLinkProps extends EntityLinkProps {
  waveId: string;
  taskId: string;
  label?: string;
}

/** Маркет → этот маркет в «Проверке». */
export function MarketReviewLink({ waveId, taskId, ...rest }: MarketReviewLinkProps) {
  return <GuardedLink route={ROUTES.review} to={reviewPath(waveId, taskId)} {...rest} />;
}

/** Товар → его карточка в справочнике SKU. */
export function SkuLink({ skuId, ...rest }: EntityLinkProps & { skuId: string }) {
  return <GuardedLink route={ROUTES.settingsSkus} to={skuPath(skuId)} {...rest} />;
}

/** Сеть, базар или маркет конкурента → «Конкуренты» с поиском по названию: группа сразу раскрыта. */
export function CompetitorLink({ name, className }: { name: string; className?: string }) {
  return (
    <GuardedLink route={ROUTES.settingsCompetitors} to={competitorPath(name)} className={className}>
      {name}
    </GuardedLink>
  );
}
