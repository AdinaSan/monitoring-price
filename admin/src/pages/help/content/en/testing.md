# Testing the system

A full run — one basket, one store, four roles — takes about an hour.

## Checklist

1. Superadmin: «Competitors» has a chain with a store and city, «Our stores» has our store.
2. Superadmin: SKU directory uploaded; categories, pack sizes and sets are in place; «Prices and sales» uploaded.
3. Superadmin: in «Create basket» filled in «What», «Where» and «When» and saved a draft.
4. Superadmin: a manager and an approver with real email addresses are added.
5. Manager: the operator is created, the link is sent. The superadmin chose them in «Who checks», clicked «Launch», then «Start collection now» — tasks appeared.
6. Operator: signed in, took the store, marked «Up to date», entered a new price, an analog, «Out of stock» and a photo, entered two prices very different from the previous or our price, finished.
7. Manager: in [Review](/review), on the «Remarks» step the card shows the reason, prices and photo; corrected one price («Fix the price») and returned another row («Return to the operator») — the cards folded; on «Without remarks» clicked «Accept all»; on «Result» the numbers match, and instead of the button it says the operator is fixing a row.
8. Operator: got the notification and fixed the row.
9. Manager: accepted the fix («Accept all» or «The price is right») and on «Result» clicked «Send for approval»; rows no longer change after that.
10. Approver: opened the store from «Waiting for approval» and clicked «Approve the store»; the manager who reviewed it could not approve it.
11. Office: the «Approved only» export contains the store; prices and photos match.
12. Approver: on the [Price index](/indexes) screen the competitor has an official PI, and «N of M found» matches what was collected.
13. Manager or approver: on the [dashboard](/) the tiles and «Collections now» lead to the right store or collection; opened «Charts and widgets» → «Customize» → added a widget, changed its size and order, removed it, «Reset»; after a reload the section stayed open.
14. Operator: in the Mini App scanned the barcode of a basket product — its card opened; linked an unknown barcode as a substitute.
15. Manager: in [Review](/review), «Details» or a click on a row shows competitors' promo history.

## Checking the calculations

A ready example: create an «Own set» basket of five products, upload our prices and sales through «Prices and sales», enter the prices and compare the index with the answer. The system runs the same numbers in an automated test.

| Product    | Our price | Sales | Makro                                        | Havas                                   |
| ---------- | --------- | ----- | -------------------------------------------- | --------------------------------------- |
| Water      | 5,000     | 100   | 4,500                                        | 5,200                                   |
| Butter     | 20,000    | 10    | 22,000                                       | 19,000                                  |
| Rice, 1 kg | 15,000    | 40    | 900 g substitute at 13,500 → 15,000 per 1 kg | 16,000                                  |
| Juice      | 12,000    | 20    | 20,000 with 1+1 → 10,000 each                | 12,500                                  |
| Cheese     | 80,000    | 5     | out of stock                                 | first 200,000, then corrected to 78,000 |

Once both stores are approved, you should get:

- **Makro — 1.05**, 4 of 5 found: 1,540,000 / 1,470,000. Cheese was not found, so it is left out on both sides.
- **Havas — 0.97**, 5 of 5 found: 1,940,000 / 1,990,000.
- While Havas cheese is 200,000, it awaits review and stays out of the index: the draft is 0.96, 4 of 5 found.
- The export has the same PI: in the file it is calculated by Excel formulas.

Dashboard widgets show the price on the tag, without promo rules. That is why juice is 20,000 there and 10,000 in the index.

## What the system must refuse

| Try this                                                    | What should happen                                            |
| ----------------------------------------------------------- | ------------------------------------------------------------- |
| Operator: «In stock» without a price                        | An error; the row is not saved                                |
| Operator: an extra zero in the price                        | A warning and the «Attention» status                          |
| Operator: open the invitation link again from another phone | The bot says the link no longer works                         |
| Add an operator with an archived number                     | The system offers to bring them back; no duplicate is created |
| Manager: send a store with an «Attention» row for approval  | No send button until the row is reviewed                      |
| Manager or approver: approve what they reviewed themselves  | Refused: review and approval need two people                  |
| Two managers edit the same row                              | The second one sees that the row has changed                  |
| Manager: open another region                                | «No access rights»                                            |
| Upload a file with an error in one row                      | The file is not loaded; the error points to the cell          |
| Enter a wrong password five times                           | Sign-in is locked for 15 minutes                              |

## Manual checks

| What                           | How                                                                               | Who                 |
| ------------------------------ | --------------------------------------------------------------------------------- | ------------------- |
| Mini App on phones             | Android 9+ and iOS 15+ in Telegram: sign-in, collection, camera photo, dark theme | Operators           |
| Poor connection                | Airplane mode mid-collection, 3–5 prices, turn it off — «Not sent» drops to zero  | Operators           |
| Admin panel in Safari and Edge | Sign-in, «Review», «Export», «Settings → Roles»                                   | Manager, superadmin |
| Uzbek texts                    | Switch to Uzbek in the admin panel, Mini App and bot                              | Native speaker      |
| Emails                         | «Export ready» after an export, «Rows awaiting review» in the morning             | Manager             |

## Reporting a problem

Write to the person who gave you access to the stand. Include:

- role and login;
- section and what you clicked;
- what you expected and what happened;
- a screenshot and the approximate time.

Do not send passwords in messages.
