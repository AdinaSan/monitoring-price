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

## Manual checks

| What                           | How                                                                               | Who                 |
| ------------------------------ | --------------------------------------------------------------------------------- | ------------------- |
| Mini App on phones             | Android 9+ and iOS 15+ in Telegram: sign-in, collection, camera photo, dark theme | Operators           |
| Poor connection                | Airplane mode mid-collection, 3–5 prices, turn it off — «Not sent» drops to zero  | Operators           |
| Admin panel in Safari and Edge | Sign-in, «Review», «Export», «Settings → Roles»                                   | Manager, superadmin |
| Uzbek texts                    | Switch to Uzbek in the admin panel, Mini App and bot                              | Native speaker      |
| Emails                         | «Export ready» after an export, «Rows awaiting review» in the morning             | Manager             |

## Reporting a problem

Write to the test-stand administrator: role and login, section and what you clicked, what you expected and what happened, a screenshot, the time.
