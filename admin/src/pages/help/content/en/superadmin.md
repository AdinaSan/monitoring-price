# Superadmin: preparing data and collections

The superadmin sets up everything operators need to receive tasks. The order matters: each step builds on the previous one. All settings — account menu → [Settings](/settings).

## How to prepare Excel files

The first step of every upload (SKU directory, new basket version, past collection) has a «What file is needed» block with the list of columns and a «Download template» button. The easiest way is to fill in the template (its sheets and headers are in Russian, as in the department's files):

- columns marked «\*» in the header are required — without them the file is not accepted, and an empty cell in such a column is a row error; columns without «\*» can be left empty or deleted;
- fill in the first sheet of the template; the «Пример» (example) sheet is a sample and can be deleted; the «Инструкция» (instructions) sheet describes every column: format, units, example;
- the template opens in Excel 2007 and newer; save an old .xls file as .xlsx first;
- extra columns do no harm — they are simply not loaded;
- the past-collection template has columns for all chains — delete the chains that were not in this collection: an empty chain column is loaded as «product not found»;
- the file is checked as a whole first and nothing is written: errors and warnings are shown in the report — fix them and upload again.

## 1. Stores and regions

[Stores and regions](/settings/locations):

1. «Regions and cities» — 14 regions and 120 cities are already there. You can add a town or a new city.
2. «Chains and bazaars» — competitor chains (type «Chain») and bazaars (type «Bazaar»).
3. «Our stores» — Korzinka stores with a code (for example, K097). Prices can be entered for items that have none yet.
4. «Stores» → «Add store»: chain, city, name, address. For a bazaar, set the pair — our store in the same region.

## 2. SKU directory

[SKU directory](/settings/skus) → xlsx upload. Your usual export works: «КМ» (category number), «Сап код», «Наименование SKU», «Бренд», «Категория товара (группа товаров)», «Спецификация». Only the code and the name are required:

- the category is taken by name; a new one is created on apply;
- the pack size is read from the name («1,5л», «900г», «500гр ± 20гр», «вес» = 1 kg);
- «Товар к товару» does not become a hint for the operator.

The report shows errors (they block the upload) and warnings (they do not). Click «Apply».

## 3. Basket and collection

[Baskets](/settings/baskets) → «Create basket»: code (e.g. KVI), name, operators and collection dates. Operators and dates can be chosen later too. «Office owner» is an employee who looks after the basket; they do not collect prices. In the basket card, «What is left before the first collection» shows what is missing:

1. «Upload new version» — the basket items from xlsx (the «Сап код», «Розн цена Korzinka» and «Объём продаж» columns are required; the header may include a period, e.g. «Объём продаж 12.09 - 22.09»).
2. «Competitors» → «Add competitor».
3. «Basket stores» → «Bind stores». The store chain must be among the basket competitors. If it is not, «Some stores will not get into the collection» appears at the top — click «Add to competitors».
4. «Basket operators» → «Assign operators». You can choose several: stores are split evenly within their regions. «Apply to current collections» also redistributes stores of the running collection that have not been started.
5. «Collection dates» → start, end and repeat → «Save dates». The end is the last day of collection, inclusive. A basket can have several collections, also in the same week and at the same time.
6. To skip the wait — «Start collection now» on any day; you can set the end date right away.
7. End date of the running collection — «Basket collections» → «Change the end date». Operators will see the new date.

The longest collection: one-time — 31 days, every week — 7, every 2 weeks — 14, every month — 28. This keeps repeating collections from overlapping.

## 4. Staff

[Roles](/settings/roles) → «Add team member»: login, full name, email, role, regions or «All regions», language, initial password (at least 12 characters). Share the password in person.

Operators are added in the same place: choose the «Operator» role, enter the name, phone and one or more regions. Instead of a password the system gives an invitation link — send it to the operator. All operators are on the «Operators» tab: «Edit» changes the name, phone and regions.

## 5. Parameters, formulas, bot

- [Parameters](/settings/parameters) — price deviation threshold, store lock timeout, reminder, invitation lifetime, free store choice, promo types.
- [Metrics and formulas](/settings/metrics) — formulas of PI and other metrics. A change applies at once to new exports, PI in the admin panel and the dashboard; the official PI of approved collections keeps the previous formula and is recalculated separately with «Recalculate» on the [Price index](/indexes) screen.
- [Telegram bot](/settings/bot) — bot status, notifications and their texts.

## 6. Past collections from Excel

To show history from before the launch in the PI trend, load old monitoring files: [Price index](/indexes) → «Past collections» → «Load a past collection». Details — [Price index and widgets](/help/indexes).

The superadmin can do everything a manager and an approver can, in all regions. The four-eyes rule does not apply to them: a store they reviewed themselves is approved with «Approve the store».
