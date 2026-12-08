# Getting started

The system replaces price monitoring in Excel: operators collect competitor prices in Telegram, the office reviews and approves them in the admin panel, and the xlsx export and the price index (PI) are calculated automatically.

## How a wave works

1. The superadmin sets up directories and the basket. A wave is created on the basket schedule (or with «Create wave now»).
2. The manager invites operators and assigns stores to them.
3. The operator takes a store in the Mini App, enters prices and photos, and finishes the collection.
4. The manager reviews rows: accepts, corrects the price or returns for rework, then sends the store for approval.
5. The approver sets the store to «Approved» — the data goes to the official export and PI.

## Roles

| Role       | Where                     | Main job                                                 |
| ---------- | ------------------------- | -------------------------------------------------------- |
| Superadmin | Admin panel, all regions  | Directories, baskets, stores, staff, parameters, bot     |
| Manager    | Admin panel, own regions  | Operators, assignments, row review, sending for approval |
| Approver   | Admin panel, own regions  | The final «Approved» status                              |
| Operator   | Telegram bot and Mini App | Collecting prices in stores                              |

## Where things are

- Sections are in the header: [Dashboard](/), [Review](/review), [Photos](/photos), [Export](/export), [Operators](/operators).
- The region you view — the selector in the header.
- Interface language — RU · UZ · EN in the header.
- Profile, settings and this section — the account menu at the top right.

Every article can be downloaded with «Download PDF», for example to send it to a colleague.
