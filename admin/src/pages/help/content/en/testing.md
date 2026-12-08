# Testing the system

A full run — one basket, one store, four roles — takes about an hour.

## Checklist

1. Superadmin: competitor chain, city and store are set up.
2. Superadmin: SKU directory uploaded; categories and pack sizes are in place.
3. Superadmin: basket with a version, competitor, store and schedule; «Create wave now» created tasks.
4. Superadmin: a manager and an approver with real email addresses are added.
5. Manager: the operator is created, the link is sent, the store is assigned.
6. Operator: signed in, took the store, marked «Up to date», entered a new price, an analog, «Out of stock» and a photo, finished.
7. Manager: accepted rows, corrected one, returned one for rework.
8. Operator: got the notification and fixed the row.
9. Manager: accepted the fix and sent the store for approval.
10. Approver: approved the store; the manager who reviewed it could not approve it.
11. Office: the «Approved only» export contains the store; prices and photos match.
12. Approver: on the [Price index](/indexes) screen the competitor has an official PI, and «N of M found» matches what was collected.
13. Manager or approver: on the [dashboard](/) «Customize» → add a widget, change its size and order, remove it, «Reset».
14. Operator: in the Mini App scanned the barcode of a basket product — its card opened; linked an unknown barcode as a substitute.
15. Manager: in [Review](/review) the SKU shows competitors' promo history.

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
