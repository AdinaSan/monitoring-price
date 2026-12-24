# Price index and widgets

The [Price index](/indexes) screen shows Korzinka's price index (PI) against competitors. The [dashboard](/) has customisable widgets in the «Charts and widgets» section.

## How to read the PI

PI = our basket / the competitor's basket over the SKUs found at the competitor. 0.91 — Korzinka is 9% cheaper, 1.00 — parity, 1.04 — 4% more expensive. Next to it, «N of M found» shows how many basket SKUs were found at the competitor. How a product's contribution is calculated is in the hint next to the heading «Biggest drivers of the PI» (the «i» icon). The formula is in [Metrics and formulas](/settings/metrics).

## The Price index screen

1. At the top, pick the week and the basket. The region comes from the header.
2. The official PI is shown: approved stores only. To see every price entered, open «Filters» → «Draft: every price entered»; such values are marked «Draft». If the collection is not approved yet, a line under the filters says so and offers «Show with every price».
3. «Filters» → «Exact matches only» — PI without analogs. Filters that are on show as labels, and the cross removes one.
4. Tabs:
   - **Competitors** — PI per competitor and basket, the PI trend by collection and «Biggest drivers of the PI» — the SKUs that move the index most;
   - **Categories and KM** — PI by category, KM and region: cheaper · more expensive · equal;
   - **Market median** — median, minimum and maximum competitor price per SKU and our price against the median;
   - **Past collections** — collections loaded from Excel.
5. Rows priced at 2× ours or more stay out of the PI until the office checks them — a banner warns about this.

## Recalculate the PI

The official PI of an approved collection is stored with the formula that was active at approval. If the superadmin changes the formula in [Metrics and formulas](/settings/metrics), the approver opens «⋯» to the right of the «Price index» heading and clicks «Recalculate» — the collection's PI is recalculated with the new formula and replaces the previous snapshot.

## Load a past collection

«Past collections» → «Load a past collection» (superadmin): basket, region, date and a monitoring file in upd.xlsx format. The file template is under «Download template»: columns marked «*» are required, and delete the columns of chains that were not in this collection — an empty chain column is loaded as «product not found». The system shows which competitors and SKUs it found and writes nothing until you click «Load collection». Loaded collections appear in the trend marked «Loaded from Excel».

## Dashboard widgets

1. Open the «Charts and widgets» section on the [dashboard](/) and find the «My widgets» block. At first it holds the default set for your role.
2. Above the widgets are «Collection for the week» and «Chart period»: they apply to all widgets at once. A widget with a collection chosen in its own settings says «collection pinned».
3. Change the size right on the card: «Narrower» / «Wider» (shown on hover). A row is always filled, so neighbouring widgets adjust. The «⋯» menu has «Customize» (region, basket, chain, category, week, period, SKU), «Move up» / «Move down» and «Remove». Removed by mistake — «Undo» in the pop-up message.
4. «Add widget» opens the [catalogue](/widgets). Every widget says «What it’s for», «You can choose» and «Example». Pick a widget, check the «Preview», set it up and click «Add to dashboard». «SKU price history», «SKU price by chain» and «Competitor promos by SKU» need an SKU.
5. On the dashboard, under the widget name, you see what it shows and the chosen filters. If there is no data, the widget explains why and offers «Open settings».
6. «⋯» next to «My widgets» → «Reset to the default set». Each employee has their own layout, saved immediately.

Widgets: «SKU price history», «SKU price by chain», «Biggest price increases», «Prices by category», «Basket cost», «Promo share», «Competitor promos by SKU», «Region comparison», «Collection coverage», «Operator ranking», «Where they collected», «Input quality».

## Promo history in review

In [Review](/review), the SKU panel shows competitors' promo history: how often a chain runs promotions on this product and the latest episodes with discount and mechanic.
