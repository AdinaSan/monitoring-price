import { beforeAll, describe, expect, it } from "vitest";
import type { Basket } from "@/shared/api";
import { currentTestAdminApi } from "@/test/api-double";
import { KVI_ID } from "@/test/basket-ids";
import { signIn } from "@/test/sign-in";
import { setupStep } from "./setup-step";

let ready: Basket;

beforeAll(async () => {
  await signIn("r.saidov");
  const basket = await currentTestAdminApi().getBasket(KVI_ID);
  const { schedule } = basket;
  if (!schedule) throw new Error("у корзины мока нет расписания");
  ready = {
    ...basket,
    competitors_count: 2,
    collectable_stores_count: 3,
    operators: [],
    schedule: { ...schedule, is_active: true },
  };
});

describe("Недостающий шаг настройки сбора", () => {
  it("корзин нет — создать корзину", () => {
    expect(setupStep([])).toEqual({ kind: "baskets", basket: null });
  });

  it("первый незаконченный шаг — по порядку настройки", () => {
    expect(setupStep([{ ...ready, active_version: null, competitors_count: 0 }])?.kind).toBe(
      "version",
    );
    expect(setupStep([{ ...ready, competitors_count: 0 }])?.kind).toBe("competitors");
    expect(setupStep([{ ...ready, collectable_stores_count: 0 }])?.kind).toBe("stores");
    expect(setupStep([{ ...ready, schedule: null }])?.kind).toBe("schedule");
  });

  it("есть готовая корзина, пусть и без операторов, — подсказка не нужна", () => {
    expect(setupStep([{ ...ready, competitors_count: 0 }, ready])).toBeNull();
  });
});
