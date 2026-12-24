# How it all works

One monitoring week as an example: who does what, where to see it and how to give an operator a task. Screen details are in the role articles.

## The main idea

- **Basket** — the list of products whose prices you need (KVI, SKVI, First Price).
- **Collection** — one run through the basket with a start and an end date, for example «KVI · 28–30 December». A basket can have several collections, also in the same week.
- **Task** — one store in one collection. The system creates tasks itself: one for every store of the basket.
- **The operator** collects the task in Telegram. The office reviews and approves. The price index (PI) is calculated from approved prices.

You do not create every task by hand. Set up the basket once and choose who collects it — after that tasks appear by themselves.

## Step 1. Set up once

1. The superadmin uploads the [SKU directory](/settings/skus), adds [competitors](/settings/competitors) with their stores and [our stores](/settings/our-stores), and uploads prices and sales there.
2. Adds people: [Roles](/settings/roles) → «Add team member». An operator only needs a name, phone and regions — the system gives an invitation link.
3. Creates a [basket](/settings/baskets) in four steps: what we check, where, who and when. Then «Launch».

## Step 2. Give an operator a task

Start with the first way: choose operators in the basket and the stores are split automatically. The others are for exceptions.

| Way                          | When                                                  | Where                                                                                 |
| ---------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Basket operators**         | The usual case: these people collect the basket       | [Basket](/settings/baskets) → «Who checks» → «Edit»                                   |
| **Assign a market**          | The operator always visits this store                 | Operator profile → «Permanent markets» → «Assign a market»                            |
| **Assign to the collection** | One-off replacement: sick leave, holiday, a new store | Operator profile → «One-time collection assignments» → «Assign to the collection»     |
| **Operators choose**         | Many stores and you do not want to assign them        | [Parameters](/settings/parameters) → «Operators can take stores not assigned to them» |

Who gets a store when there are several operators:

1. First — the operator pinned to the store.
2. If nobody is pinned — one of the basket operators who works in the store's region. Stores are split evenly.
3. If there is no such operator, the store stays free.

On the basket page, in «Where we check» → «Edit», every store shows who collects it. You can also pin an operator there, from the store menu.

How to assign a store from the profile:

1. [Operators](/operators) → click the operator.
2. «Assign a market» → find the store. The list has only stores in the operator's regions. If yours is missing — «Edit» and add the region.
3. Is the collection already running? Turn on «Apply to current collections» — the operator gets the store now, not from the next collection.

What the operator sees: a Telegram message «New task for collection» with the stores and the deadline, and an «Open tasks» button. It arrives when the collection starts and every time you add a store in a running collection.

Check before the collection starts:

- every store of the basket shows who collects it — otherwise the task exists but nobody takes it;
- the operator has signed in to the bot: they are not on the «Not activated» tab;
- the basket is tagged «Launched», not «Draft».

## Step 3. Follow the collection

Open the [dashboard](/):

- **three tiles** — «Waiting for review», «Needs attention», «Still being collected»: what needs doing today;
- **«Collections now»** — for each collection, how many stores are collected and approved, and the deadline;
- **«In stores now»** and the **«Needs attention»** list — who is where and what is stuck.

| What you see                           | What to do                                                                          |
| -------------------------------------- | ----------------------------------------------------------------------------------- |
| «Not started» and the deadline is near | Call the operator or assign the store to someone else for this collection           |
| «In progress» but the operator is gone | «Release lock» — entered prices are kept, another operator can take the store       |
| The operator is ill or has left        | «Move to archive» and assign their stores to someone else: entered prices are kept  |
| «Not collected»                        | The deadline passed and nobody took it. It will be collected in the next collection |

## Step 4. Review prices

[Review](/review) → collection → a store from «Waiting for review». Go in this order:

1. Click «Accept without remarks (N)» — all rows without remarks are accepted at once.
2. Look through the cards in «Need attention»: the reason, the prices and the price tag photo. The price is right — «The price is right». A typo is visible on the photo — «Fix the price». Unclear — «Return to the operator» with a comment: the operator gets a message.
3. Read the hint under the buttons: it says what is still left.
4. Everything is reviewed — «Send for approval».

The approver opens the store from «Waiting for approval» and clicks «Approve». It must be another person: whoever reviewed the rows does not approve them.

## Step 5. See the result

- [Price index](/indexes) — PI by competitor. 0.91 means Korzinka is 9% cheaper. The official PI is shown by default, over approved stores only. Until the collection is approved, press «Show with every price».
- [Export](/export) — Excel with formulas and photo links.
- [Dashboard](/) → «Charts and widgets» → «My widgets» — products that got more expensive, promo share, operator work.

## If something does not add up

| Question                                              | Why                                                                                                              |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| The collection was not created                        | The basket is a draft or something is missing. The basket page says what: products, competitors, stores or dates |
| Not enough time to collect                            | Basket page → «Basket collections» → «Change the end date» of the running collection                             |
| The basket changed but the collection has the old one | Changes apply from the next collection, the current one is finished as it was                                    |
| The operator does not see a store                     | They are not chosen in the basket or pinned to the store, or the store region is not added to them               |
| There is no «Send for approval» button                | The hint under the buttons says what is left: rows with remarks, in rework or not marked                         |
| PI is empty                                           | The collection is not approved yet — «Show with every price»                                                     |
| PI has fewer products than the basket                 | Products not found at the competitor are not counted. See «N of M found» next to it                              |
