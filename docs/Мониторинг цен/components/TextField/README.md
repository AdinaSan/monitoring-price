# TextField

Поле, залитое `surface-2`, с маленькой подписью внутри сверху (как «Логин» и «Пароль» на экране входа).

## Разметка
`label.kz-field` › `.kz-field__label` + `input|textarea.kz-field__input`. Цена — `.kz-field--price` (28px, табличные цифры) с `.kz-field__row` и `.kz-field__unit`. Ошибка — `.is-error` + `.kz-field__hint--error`. Поиск — `.kz-search` с кнопкой сканера справа.

## Правила
- Радиус `radius-field` (10px); в фокусе — белый фон и обводка `ink`.
- Цены: `inputmode="decimal"` (цифровая клавиатура), разделитель разрядов — пробел, валюта отдельным серым словом.
- Плейсхолдер — `text-tertiary`. Ошибка — красная обводка и текст `brand-red` (критическая ошибка ввода).
