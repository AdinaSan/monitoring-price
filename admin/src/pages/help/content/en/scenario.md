# How it all works

One monitoring week as an example: who does what, where to see it and how to give an operator a task. Screen details are in the role articles.

## The main idea

- **Basket** — the list of products whose prices you need (KVI, SKVI, First Price).
- **Wave** — one collection of the basket, for example «wave 51, Monday to Wednesday».
- **Task** — one store in one wave. The system creates tasks itself: one for every store of the basket.
- **The operator** collects the task in Telegram. The office reviews and approves. The price index (PI) is calculated from approved prices.

You do not create every task by hand. Set up the basket once and choose who collects it — after that tasks appear by themselves.

## Step 1. Set up once

1. The superadmin uploads the [SKU directory](/settings/skus) and adds [competitor stores](/settings/locations).
2. Creates a [basket](/settings/baskets): uploads the product list, adds competitors, binds stores.
3. Chooses the basket operators and the «Wave dates»: start, end and repeat — once, every week, every 2 weeks or every month.
4. Adds people: [Roles](/settings/roles) → «Add team member». An operator only needs a name, phone and regions — the system gives an invitation link.

## Step 2. Give an operator a task

Start with the first way: choose operators in the basket and the stores are split automatically. The others are for exceptions.

| Way                    | When                                                  | Where                                                                 |
| ---------------------- | ----------------------------------------------------- | --------------------------------------------------------------------- |
| **Basket operators**   | The usual case: these people collect the basket       | [Basket](/settings/baskets) → «Basket operators» → «Assign operators» |
| **Assign a market**    | The operator always visits this store                 | Operator profile → «Permanent markets» → «Assign a market»            |
| **Assign to the wave** | One-off replacement: sick leave, holiday, a new store | Operator profile → «One-time wave assignments» → «Assign to the wave» |
| **Operators choose**   | Many stores and you do not want to assign them        | [Parameters](/settings/parameters) → «Free store choice»              |

Who gets a store when there are several operators:

1. First — the operator pinned to the store.
2. If nobody is pinned — one of the basket operators who works in the store's region. Stores are split evenly.
3. If there is no such operator, the store stays free.

The basket card shows who collects each store. You can also pin an operator there, from the store menu.

How to assign a store from the profile:

1. [Operators](/operators) → click the operator.
2. «Assign a market» → find the store. The list has only stores in the operator's regions. If yours is missing — «Edit» and add the region.
3. Is the wave already running? Turn on «Apply to current waves» — the operator gets the store now, not from the next wave.

What the operator sees: a Telegram message «New task for wave» with the stores and the deadline, and an «Open tasks» button. It arrives when the wave starts and every time you add a store in a running wave.

Check before the wave starts:

- every store of the basket shows who collects it — otherwise the task exists but nobody takes it;
- the operator has signed in to the bot: they are not on the «Not activated» tab;
- the basket card does not say that the wave will not be created.

## Step 3. Follow the collection

Open the [dashboard](/):

- **wave progress** — how many stores are not started, in progress, collected, approved;
- **«In stores now»** — who is where right now;
- **stores that need attention** — overdue, not collected, in rework.

| What you see                           | What to do                                                                         |
| -------------------------------------- | ---------------------------------------------------------------------------------- |
| «Not started» and the deadline is near | Call the operator or assign the store to someone else for this wave                |
| «In progress» but the operator is gone | «Release lock» — entered prices are kept, another operator can take the store      |
| The operator is ill or has left        | «Move to archive» and assign their stores to someone else: entered prices are kept |
| «Not collected»                        | The deadline passed and nobody took it. It will be collected in the next wave      |

## Step 4. Review prices

[Review](/review) → wave → store. Look in this order:

1. Filter by warnings: the price differs a lot from the last one or from ours. Open the price tag photo.
2. The price is right — «Accept». A typo is visible on the photo — «Accept with correction». Unclear — «Return for rework» with a comment: the operator gets a message.
3. Select the other rows and accept them together.
4. Everything is reviewed — «Send for approval».

The approver opens the store and clicks «Approve». It must be another person: whoever reviewed the rows does not approve them.

## Step 5. See the result

- [Price index](/indexes) — PI by competitor. 0.91 means Korzinka is 9% cheaper. The official PI is shown by default, over approved stores only. Until the wave is approved, turn on «Draft».
- [Export](/export) — Excel with formulas and photo links.
- [Dashboard](/) → «My widgets» — products that got more expensive, promo share, operator work.

## If something does not add up

| Question                                        | Why                                                                                                |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| The wave was not created                        | The basket card shows the reason: no active version, competitors, stores or dates                  |
| Not enough time to collect                      | Basket card → «Basket waves» → «Change the end date» of the running wave                           |
| The basket changed but the wave has the old one | Changes apply from the next wave, the current one is finished as it was                            |
| The operator does not see a store               | They are not chosen in the basket or pinned to the store, or the store region is not added to them |
| «Send for approval» is inactive                 | There are unmarked products, rows in rework or unaccepted «Attention» rows                         |
| PI is empty                                     | The wave is not approved yet — turn on «Draft»                                                     |
| PI has fewer products than the basket           | Products not found at the competitor are not counted. See «N of M found» next to it                |
