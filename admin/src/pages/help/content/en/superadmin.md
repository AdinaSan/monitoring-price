# Superadmin: preparing data and collections

The superadmin sets up everything operators need to receive tasks. The order matters: each step builds on the previous one. All settings — account menu → [Settings](/settings).

## How to prepare Excel files

The first step of every upload (competitors, SKU directory, prices and sales, new basket version, past collection) has a «What file is needed» block with the list of columns and a «Download template» button. The easiest way is to fill in the template (its sheets and headers are in Russian, as in the department's files):

- columns marked «\*» in the header are required — without them the file is not accepted, and an empty cell in such a column is a row error; columns without «\*» can be left empty or deleted;
- fill in the first sheet of the template (for «Prices and sales» — the «Цены» and «Продажи» sheets); the «Пример» (example) sheet is a sample and can be deleted; the «Инструкция» (instructions) sheet describes every column: format, units, example;
- the template opens in Excel 2007 and newer; save an old .xls file as .xlsx first;
- extra columns do no harm — they are simply not loaded;
- the past-collection template has columns for all chains — delete the chains that were not in this collection: an empty chain column is loaded as «product not found»;
- the file is checked as a whole first and nothing is written: errors and warnings are shown in the report — fix them and upload again.

## 1. Regions, competitors and our stores

In [Settings](/settings) these are three sections.

**[Regions and cities](/settings/regions).** 14 regions and 120 cities are already there. You can add a town or a new city.

**[Competitors](/settings/competitors).** Chains and bazaars, each with its own stores inside. Click a name to open the list.

1. «Add competitor»: name, type («Chain» or «Bazaar») and all its stores at once — region, city, name, address. For the next one — «Another store».
2. To add a store later — the «Store» button with a plus next to the competitor.
3. If the chain's branches have different prices, tick «Prices differ by branch — check every branch separately».

What the store labels mean:

- «The operator goes here» — the primary store. The first store of a chain in a region becomes primary, the next ones become reserve;
- «Reserve» — backs up the primary. To change the primary — «Make primary», it applies from the next collection;
- «Checked separately» — in a chain with different prices the operator visits every branch;
- «Compared with …» — for a bazaar: which of our stores its prices are compared with.

If a chain ends up with several primary stores in one region, a warning appears — choose one.

To add many stores at once — «Upload Excel». Columns: «Конкурент\*» (competitor), «Вид\*» (type), «Город\*» (city), «Маркет\*» (store), «Адрес» (address), «Наш магазин» (our store). Before applying, we show what will be added. If the file has an error, nothing is saved. Existing stores are neither changed nor deleted.

**[Our stores](/settings/our-stores).** Korzinka stores with a code (for example, K097): «Add our store». Prices and sales are here too — section 3.

## 2. SKU directory

[SKU directory](/settings/skus) → «Upload Excel». Your usual export works: «КМ» (category number), «Сап код», «Наименование SKU», «Бренд», «Категория товара (группа товаров)», «Спецификация». Only the code and the name are required.

- the category is taken by name; a new one is created on apply and gets its number from «КМ»; if there is no name, it is found by number;
- the pack size is read from the name («1,5л», «900г», «500гр ± 20гр», «вес» = 1 kg);
- «Товар к товару» in «Спецификация» means «compare with exactly the same product»; any other text becomes the operator's «what to look for» hint;
- if you have barcodes, add the «Штрихкод EAN» column: the operator's scanner uses it.

The report shows errors (they block the upload) and warnings (they do not). Click «Apply».

To find an item use the search and the category above the list. The rest (no barcode, source, PI group, archive, order) is in «Filters»; chosen filters show as labels, and the cross removes one.

### Sets

A set is a label on a product: KVI, SKVI, TOP or First Price. A product can be in several sets.

- At the top of the directory there are set cards: how many products each set has and how many lack a price or sales. Press a card to see only that set in the list.
- To change the sets of one product — press the product name → sets.
- To change many — the «Набор» column in the directory file (several sets separated by commas). Before applying, the report shows how many products each set gains and loses.
- An empty «Набор» cell does not change the product's sets.

A basket by a set takes all products with that label and refreshes its contents before every collection.

## 3. Prices and sales

This is one file for all baskets. [Our stores](/settings/our-stores) → «Upload prices and sales». The file has two sheets, and you may fill in only one:

- «Цены» (prices): store code, SAP code, price, price without promo, promo end date;
- «Продажи» (sales): SAP code, sales volume, purchase price.

Check the report and click «Apply». Prices and sales that are not in the file are not deleted.

Sales volume is needed for the price index: it is the weight of a product. The more of a product is sold, the more its price moves the index. A product without sales volume does not affect the index.

«Our stores» shows when prices and sales were last updated and how many products in sets lack a price or sales. Click a store → «Store prices»:

- «For all baskets» — prices from this file; you can correct them here and add missing ones on «Without price»;
- «From the basket file» — prices from a single basket's file.

## 4. Basket and collection

First set up competitors, products and operators. Then [Baskets](/settings/baskets) → «Create basket». A four-step «New basket» opens; «Summary» shows what is already filled in.

1. «What we check» — type «Regular» (collected all the time) or «One-off» (one collection on request). For a regular basket choose the set KVI, SKVI, TOP, First Price or «Own set». Pick your own list from the directory or upload an xlsx with one column «Сап код». Enter a name — the system creates the code itself.
2. «Where we check» — tick chains by region, and separate stores for bazaars and chains with different prices. In every region with chains choose our store to compare with.
3. «Who checks» — operators of the chosen regions. You can choose several: stores are split between them. Every region needs at least one.
4. «When» — start and end (both days are part of the collection) and repeat: every week, every 2 weeks, once a month or «I launch it by hand». A one-off basket has no repeat. The collection is named by its dates.

«Launch» works when all four steps are filled in. Not ready — «Save draft and exit»: a name is enough.

A basket made from a set or your own list takes prices and sales from the «Prices and sales» file and refreshes its contents before every collection. A running collection does not change.

### The basket page

Under the name — the basket type and «Launched» or «Draft». Then four cards: «What we check», «Where we check», «Who checks», «When». To change one, click «Edit».

- A draft shows at the top what is missing and has a «Launch» button.
- «Update the contents now» appears when the contents, prices or sales have changed and are due to update before the next collection.
- «Contents history» — earlier versions of the contents.
- «Basket collections» — running and past collections. For a running one you can «Change the end date»; operators will see the new date.
- «Start collection now» — a collection on any day, without waiting for the start.
- «Who checks» → «Edit»: «Apply to current collections» also redistributes stores of the running collection that have not been started.

The longest collection: one-off — 31 days, every week — 7, every 2 weeks — 14, every month — 28. This keeps repeating collections from overlapping.

## 5. Staff

[Roles](/settings/roles) → «Add team member»: login, full name, email, role, regions or «All regions», language, initial password (at least 12 characters). Share the password in person.

Operators are added in the same place: choose the «Operator» role, enter the name, phone and one or more regions. Instead of a password the system gives an invitation link — send it to the operator. All operators are on the «Operators» tab: «Edit» changes the name, phone and regions.

## 6. Parameters, formulas, bot

- [Parameters](/settings/parameters) — sections by topic, one open at a time: work in a store, collection days, price index, messages, invitations and photos, contact, sign-in and security. What a parameter is for and which numbers are allowed is under the «i» next to its name. Change a value and «Save» appears next to it. Promo types are on the second tab.
- [Metrics and formulas](/settings/metrics) — what each metric shows; press a row for the formula and «Edit». A change applies at once to new exports, PI in the admin panel and the dashboard; the official PI of approved collections keeps the previous formula and is recalculated separately: [Price index](/indexes) → «⋯» → «Recalculate».
- [Telegram bot](/settings/bot) — bot status, notifications and their texts.

## 7. Past collections from Excel

To show history from before the launch in the PI trend, load old monitoring files: [Price index](/indexes) → «Past collections» → «Load a past collection». Details — [Price index and widgets](/help/indexes).

The superadmin can do everything a manager and an approver can, in all regions. The four-eyes rule does not apply to them: a store they reviewed themselves is approved with «Approve the store».
