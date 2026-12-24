import type { Basket } from "../types";
import type { MockContext } from "./context";
import { notFoundError } from "./errors";

/** Ответственный корзины: только действующий сотрудник, иначе 404, как на сервере. */
export function basketOwner(ctx: MockContext, id: string | null | undefined): Basket["owner"] {
  if (id === null || id === undefined) return null;
  const found = ctx.users.find(({ user }) => user.id === id && user.status === "active");
  if (!found) throw notFoundError();
  return { id: found.user.id, full_name: found.user.full_name };
}
