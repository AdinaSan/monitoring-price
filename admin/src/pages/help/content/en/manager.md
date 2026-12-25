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

Usually the system hands out stores itself, between the operators the superadmin chose in the basket. For exceptions: «Operator profile» → «Markets» tab: «Permanent markets» → «Assign a market» (every new collection) or «Markets in collection» → «Assign a free market» (once).

## Follow the collection

At the top of the [dashboard](/) is what needs doing today: the «Waiting for review», «Needs attention» and «Still being collected» tiles. Below are «Collections now», the «Needs attention» list and «In stores now». Clicking a store opens exactly that store in «Review». If an operator disappears with a locked store — «Release lock», entered prices are kept. «In store» means collecting now; «Offline» means not in any store at the moment.

## Review a store

Open [Review](/review) and pick the collection in the list at the top right — it is named «basket · dates». On the left the stores are grouped by whose move it is: «To review», «With the operator», «Done». On a computer the first store that needs work opens by itself. On a phone you see the list first; «All stores» takes you back to it.

A store is reviewed in three steps. The first step with work opens, and you can go to any of them. The «Summary» is always next to the steps: what is resolved and what is left.

1. **Remarks** — only the items where the system noticed an odd price. The card shows the reason, the competitor price, the previous price and our price, and the price tag photo. Choose an action:
   - «The price is right» — the item is accepted;
   - «Fix the price» — enter the right price and click «Save»;
   - «Return to the operator» — give a reason and a comment, the operator gets a Telegram message.

   A resolved card folds into one line, «Change» opens it again. Returned items say «Waiting for the operator» — you can still move on.

2. **Without remarks** — «Accept all (N)» accepts the other items at once. «Show items» opens the list: you can look at any item and return it.
3. **Result** — how many items are accepted, fixed, returned and not marked. The «Send for approval» button is here too. If it is missing, the screen says why.

**The operator has not marked every item.** You can still send the store for approval: the «Result» step asks you to confirm. Items that are not marked do not go into the index or the export; the rest do. If you want the operator to finish, return any item to them and ask in the comment to mark the rest.

Click an item (on a card — «Details») to see its history and competitors' promotions. There you can also «Accept with correction», «Return for rework» or say «Thank you».

After a store is sent for approval, its prices cannot be changed, and «Next store» opens the next one that needs work. The collection, store and step are kept in the page address, so you can send the link to a colleague. If a colleague changes an item at the same time, the system shows the current version.

## Export to Excel

[Export](/export) asks three things, and each already has an answer. For a regular file just press «Create the file».

1. «Which collection» — the latest one is already chosen.
2. «Which prices» — «Approved only» or «All entered — a draft», and the region.
3. «What goes into the file» — the «Details» and «Summary» sheets and how photos open: with admin sign-in or by temporary links.

«Result» shows how many stores go into the file. If none is approved yet, you can export a draft or open «Review» right there. The finished file appears in «Export history»: «Download», and temporary photo links can be revoked with «Revoke links».

## Price index and widgets

The PI against competitors is on the [Price index](/indexes) screen. In the «Charts and widgets» section of the [dashboard](/) you can build your own widgets: collection progress, operator ranking and input quality, products that got more expensive. Details — [Price index and widgets](/help/indexes).

In the catalogue every widget says «What it’s for», «You can choose» and «Example». On the dashboard, under the widget name, you see what it shows and the chosen filters. If there is no data, the widget explains why and offers «Open settings».
