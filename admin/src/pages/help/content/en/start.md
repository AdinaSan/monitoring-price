# Getting started

The system replaces price monitoring in Excel: operators collect competitor prices in Telegram, the office reviews and approves them in the admin panel, and the xlsx export and the price index (PI) are calculated automatically.

## How a collection works

1. The superadmin sets up directories and the basket, chooses operators and dates. A collection is created on the start day (or on any day with «Start collection now»).
2. The manager invites operators and assigns stores to them if needed.
3. The operator takes a store in the Mini App, enters prices and photos, and finishes the collection.
4. The manager reviews rows: accepts, corrects the price or returns for rework, then sends the store for approval.
5. The approver sets the store to «Approved» — the data goes to the official export and PI.
6. The [Price index](/indexes) screen and the dashboard widgets show how Korzinka's prices compare with competitors — see [Price index and widgets](/help/indexes).

## Roles

| Role       | Where                     | Main job                                                 |
| ---------- | ------------------------- | -------------------------------------------------------- |
| Superadmin | Admin panel, all regions  | Directories, baskets, stores, staff, parameters, bot     |
| Manager    | Admin panel, own regions  | Operators, assignments, row review, sending for approval |
| Approver   | Admin panel, own regions  | The final «Approved» status, PI recalculation            |
| Operator   | Telegram bot and Mini App | Collecting prices in stores                              |

## Where things are

- Sections are in the header: [Dashboard](/), [Review](/review), [Photos](/photos), [Export](/export), [Baskets](/settings/baskets), [Price index](/indexes). Which sections you see depends on your role.
- [Dashboard](/) — what needs doing today: the «Waiting for review», «Needs attention» and «Still being collected» tiles; below are «Collections now», «Needs attention» and «In stores now». Charts and widgets are in the «Charts and widgets» section, which stays collapsed until you open it.
- Operators — for the superadmin in «Settings → [Roles](/settings/roles?tab=operators)», for managers in the [Operators](/operators) section of the header.
- The region you view — the selector in the header.
- Interface language — RU · UZ · EN in the header.
- «Help» — a button in the header and an item in the account menu at the top right. Profile and settings are in that menu too.
- Managers and approvers can be given «All regions» — then every region is available in the selector.

## Where to start

1. See the big picture and how to give an operator a task: [How it all works](/help/scenario).
2. Read the article for your role: [Superadmin](/help/superadmin), [Manager](/help/manager), [Approver](/help/approver). Send operators the [operator guide](/help/operator).
3. Go through the [system check](/help/testing) — the full path from a basket to an approved export.
4. What changed in recent versions — see [What's new](/help/whats-new).

Every article can be downloaded with «Download PDF», for example to send it to a colleague.
