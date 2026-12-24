# Row and store statuses

Statuses update in real time — both in the admin panel and in the Mini App.

## Row (product in a task)

| Status            | Set by   | When                                                                                                                                     |
| ----------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Not marked        | System   | The row has not been touched                                                                                                             |
| Up to date        | Operator | The price has not changed                                                                                                                |
| Entered           | Operator | A price, «Out of stock» or a substitute was entered                                                                                      |
| Attention         | System   | The price differs from the previous one by more than the threshold, looks like an extra zero, or differs from the Korzinka price twofold |
| Needs rework      | Manager  | Returned the row to the operator with a comment                                                                                          |
| Checked by office | Manager  | Accepted the row, possibly with a price correction                                                                                       |

## Store in a collection

| Status        | Meaning                                                           |
| ------------- | ----------------------------------------------------------------- |
| Not started   | The task exists, nobody took it                                   |
| In progress   | An operator took the store and holds it                           |
| Collected     | The operator finished the collection                              |
| In rework     | Some rows were returned to the operator                           |
| Approved      | The approver set the final status; data goes to the export and PI |
| Not collected | The collection closed and the store was not done                  |
