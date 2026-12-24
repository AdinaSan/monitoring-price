import { expect, test } from "@playwright/test";
import { MOCK_PROMO_TYPES } from "../src/shared/api/collection/mock/fixtures-promo-types";
import { openCard, saveStatus, shelfPriceInput, t } from "./support/app";
import { notMarkedRow, previousPrice } from "./support/mock-data";

const EXTRA_ZERO_FACTOR = 10;
const PROMO_PRICE_FACTOR = 0.85;
const PROMO_DISCOUNT_PERCENT = 15;
const PRICE_ROUNDING = 100;
const ANALOG_QTY_GRAMS = "900";
const ANALOG_PRICE = 29_900;
/** Цена за нашу фасовку (1 кг) = 29 900 / 0,9 кг, округлённая как в интерфейсе. */
const ANALOG_PRICE_PER_KG = "33 222";
const CARD_PRICE = "9900";

const previous = previousPrice(notMarkedRow);

test.describe("Карточка SKU", () => {
  test("цена на полке сохраняется сама, строка получает статус «Внесено»", async ({ page }) => {
    await openCard(page, notMarkedRow);
    await expect(page.getByText(t("row_status.not_marked"), { exact: true })).toBeVisible();

    await shelfPriceInput(page).fill(String(previous + 500));
    await shelfPriceInput(page).blur();

    await expect(page.getByText(t("row_status.entered"), { exact: true })).toBeVisible();
    await expect(saveStatus(page)).toHaveText(t("offline.autosaved"));
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("цена далеко от прошлой: предупреждение «Проверьте цену» и статус «Внимание»", async ({
    page,
  }) => {
    await openCard(page, notMarkedRow);
    await expect(page.getByText(t("app.card.warn_title"))).toHaveCount(0);

    await shelfPriceInput(page).fill(String(previous * EXTRA_ZERO_FACTOR));
    await shelfPriceInput(page).blur();

    await expect(page.getByText(t("app.card.warn_title"))).toBeVisible();
    await expect(page.getByText(t("app.card.warn_photo"))).toBeVisible();
    await expect(page.getByText(t("row_status.attention"), { exact: true })).toBeVisible();
  });

  test("«Следующий SKU» сохраняет ввод и открывает следующую неотмеченную строку", async ({
    page,
  }) => {
    await openCard(page, notMarkedRow);
    await shelfPriceInput(page).fill(String(previous));
    await page.getByRole("button", { name: t("sku.next") }).click();
    await expect(page).not.toHaveURL(new RegExp(notMarkedRow.id));
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(notMarkedRow.sku.name);
  });

  test("«Нет в наличии» сохраняется сразу и убирает поля цены", async ({ page }) => {
    await openCard(page, notMarkedRow);
    await page.getByRole("radio", { name: t("sku.oos") }).click();
    await expect(shelfPriceInput(page)).toHaveCount(0);
    await expect(page.getByText(t("row_status.entered"), { exact: true })).toBeVisible();
  });

  test("аналог: бренд, фасовка и цена пересчитываются на нашу фасовку", async ({ page }) => {
    await openCard(page, notMarkedRow);
    await page.getByRole("radio", { name: t("sku.analog") }).click();

    await page.getByRole("textbox", { name: t("sku.brand") }).fill("Бренд-аналог");
    const volume = page.getByRole("textbox", { name: t("sku.volume") });
    await volume.fill(ANALOG_QTY_GRAMS);
    // Уход из поля без единицы показывает ошибку под полем и сдвигает кнопки: ждём, пока вёрстка уляжется.
    await volume.blur();
    await expect(saveStatus(page)).toHaveText(t("app.card.not_saved_invalid"));
    await page
      .getByRole("radiogroup", { name: t("app.card.analog_unit") })
      .getByRole("radio", { name: t("app.pack_units.g"), exact: true })
      .click();
    await shelfPriceInput(page).fill(String(ANALOG_PRICE));
    await shelfPriceInput(page).blur();

    await expect(
      page.getByText(t("app.card.per_our_pack", { price: ANALOG_PRICE_PER_KG })),
    ).toBeVisible();
    await expect(page.getByText(t("row_status.entered"), { exact: true })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("промо: цена без акции открывается по ссылке, считается скидка, дата вводится цифрами", async ({
    page,
  }) => {
    await openCard(page, notMarkedRow);
    const promoPrice =
      Math.round((previous * PROMO_PRICE_FACTOR) / PRICE_ROUNDING) * PRICE_ROUNDING;
    // Пока акции нет, поля цены без акции на экране нет — только ссылка.
    await expect(page.getByRole("textbox", { name: t("app.card.regular_label") })).toHaveCount(0);
    await page.getByRole("button", { name: t("app.card.promo_open") }).click();
    await page.getByRole("textbox", { name: t("app.card.regular_label") }).fill(String(previous));
    await shelfPriceInput(page).fill(String(promoPrice));

    await expect(
      page.getByText(t("app.card.promo_discount", { percent: PROMO_DISCOUNT_PERCENT })),
    ).toBeVisible();
    const cardMechanic = MOCK_PROMO_TYPES.find((type) => type.input_fields.includes("card_price"));
    expect(cardMechanic).toBeDefined();
    await page
      .getByRole("radiogroup", { name: t("promo.mech") })
      .getByRole("radio", { name: cardMechanic?.name_ru })
      .click();
    await page.getByRole("textbox", { name: t("promo.m_card") }).fill(CARD_PRICE);
    await page.getByRole("textbox", { name: t("promo.m_card") }).blur();

    const until = page.getByRole("textbox", { name: t("app.card.promo_until") });
    await until.fill("3102");
    await until.blur();
    await expect(page.getByText(t("app.card.errors.promo_until_invalid"))).toBeVisible();
    await until.fill("31122027");
    await until.blur();
    await expect(until).toHaveValue("31.12.2027");
    await expect(page.getByText(t("app.card.errors.promo_until_invalid"))).toHaveCount(0);

    await expect(page.getByText(t("sku.promo"), { exact: true })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
});
