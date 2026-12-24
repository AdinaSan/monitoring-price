# Manager: operators and price review

The manager runs the collection in their regions: invites operators, follows the progress, reviews rows and sends stores for approval.

## Invite an operator

1. [Operators](/operators) → «Add operator»: full name, phone (+998 and 9 digits — the operator's Telegram number), one or more regions. Later «Edit» in the row menu changes the name, phone and regions.
2. «Create and get link». The link is shown once, works once and is valid for 72 hours — send it to the operator.
3. Before signing in the operator is under «Not activated», after — «Active».
4. Row menu: «Reissue link», «Revoke link», «Move to archive».

You can send the operator the [operator guide](/help/operator) as a PDF.

## An operator left or came back

An operator cannot be deleted for good: the price history depends on them. Use the archive instead.

- **Move to archive** (row menu). Access to the bot and Mini App closes at once and the operator gets a message. Stores they have not finished become free — assign them to someone else; entered prices are kept.
- **Bring back** — in either of two ways:
  - the «Archive» tab → row menu → «Return from archive»;
  - «Add operator» with the same number → the system recognises them and offers «Return from archive». The name and regions come from the form.
- Then send the operator the new link: the old one does not work. Stores assigned to them come back if nobody has taken them yet.
- **The phone number changed** — use «Edit» for a working operator. The number now belongs to someone else — first change the number of the archived operator.

## Assign stores

Step by step — in [How it all works](/help/scenario).

Usually the system hands out stores itself, between the operators the superadmin chose in the basket. For exceptions: «Operator profile» → «Assign a market» (every new collection) or «Assign to the collection» (once).

## Follow the collection

On the [dashboard](/) — collection progress and «In stores now». If an operator disappears with a locked store — «Release lock», entered prices are kept. «In store» means collecting now; «Offline» means not in any store at the moment.

## Review a store

1. [Review](/review) → collection → store. Filters: «All», «Warnings only», «Not checked», «In rework».
2. Per row: «Accept», «Accept with correction», «Return for rework» (reason and comment — the operator is notified), «Thank you».
3. Several rows — select them and accept together.
4. «Send for approval» is available when the store is collected, all SKUs are marked, and there are no rows in rework or unaccepted «Attention» rows.

## Price index and widgets

The PI against competitors is on the [Price index](/indexes) screen, and on the [dashboard](/) you can build your own widgets: collection progress, operator ranking and input quality, products that got more expensive. Details — [Price index and widgets](/help/indexes).
