import { z } from 'zod';
import {
  FORMULA_MAX_LENGTH,
  FormulaField,
  FormulaFieldType,
  FormulaFunction,
  FormulaIssue,
  FunctionKind,
} from '../formula';

const DescriptionSchema = z
  .object({
    ru: z.string().meta({ description: 'Русский.', example: 'Наша цена, сум' }),
    uz: z.string().meta({
      description: 'Узбекский (латиница).',
      example: 'Bizning narx, söm',
    }),
    en: z
      .string()
      .meta({ description: 'Английский.', example: 'Our price, sum' }),
  })
  .meta({ id: 'FormulaHint', description: 'Подсказка на 3 языках.' });

export const FormulaIssueSchema = z
  .object({
    issue: z.enum(FormulaIssue).meta({
      description:
        'Причина: `empty` — пусто; `too_long` — длиннее предела; `unexpected_character` — недопустимый символ; `unexpected_token` — лишний элемент; `unexpected_end` — формула оборвалась (нет `)` или аргумента); `unknown_name` — нет такого поля; `unknown_function` — нет такой функции; `argument_count` — не то число аргументов; `field_outside_aggregate` — поле вне `SUM`/`AVERAGE`/…; `nested_aggregate` — агрегат внутри агрегата; `no_aggregate` — нет ни одного агрегата; `too_deep` — слишком глубокая вложенность.',
      example: FormulaIssue.UnknownName,
    }),
    position: z.int().min(0).meta({
      description:
        'Позиция символа в формуле (с 0) — для подсветки в редакторе.',
      example: 4,
    }),
    token: z.string().nullable().meta({
      description:
        'Имя поля, функции или символ, на котором ошибка; null — нет.',
      example: 'price',
    }),
  })
  .meta({ id: 'FormulaIssue', description: 'Почему формула не принята.' });

export const CheckFormulaSchema = z
  .object({
    formula: z.string().max(FORMULA_MAX_LENGTH).meta({
      description: 'Формула для проверки (не сохраняется).',
      example:
        'SUM(our_price * sales_qty, found) / SUM(competitor_price * sales_qty, found)',
    }),
  })
  .meta({ id: 'CheckFormulaRequest' });

export type CheckFormula = z.infer<typeof CheckFormulaSchema>;

export const FormulaCheckSchema = z
  .object({
    valid: z
      .boolean()
      .meta({ description: 'Формулу можно сохранить.', example: true }),
    issue: FormulaIssueSchema.nullable().meta({
      description: 'Причина отказа; null — формула верна.',
      example: null,
    }),
    fields: z.array(z.enum(FormulaField)).meta({
      description: 'Поля, которые читает верная формула; пусто — при ошибке.',
      example: [
        FormulaField.OurPrice,
        FormulaField.SalesQty,
        FormulaField.Found,
      ],
    }),
    excel: z.string().nullable().meta({
      description:
        'Пример той же формулы в Excel для строк 2–101 (поля по столбцам в порядке списка полей) — для подсказки офису; null — при ошибке.',
      example: 'IFERROR(SUM(IF(…)),"")',
    }),
  })
  .meta({ id: 'FormulaCheck', description: 'Итог проверки формулы.' });

export type FormulaCheck = z.infer<typeof FormulaCheckSchema>;

export const FormulaCatalogSchema = z
  .object({
    fields: z
      .array(
        z.object({
          name: z.enum(FormulaField).meta({
            description: 'Имя поля в формуле.',
            example: FormulaField.OurPrice,
          }),
          type: z.enum(FormulaFieldType).meta({
            description:
              '`number` — число (пусто — строка не входит в агрегат); `boolean` — да/нет (пусто — нет).',
            example: FormulaFieldType.Number,
          }),
          description: DescriptionSchema,
        }),
      )
      .meta({
        description: 'Поля строки, которые можно использовать в формуле.',
      }),
    functions: z
      .array(
        z.object({
          name: z
            .enum(FormulaFunction)
            .meta({ description: 'Функция.', example: FormulaFunction.Sum }),
          kind: z.enum(FunctionKind).meta({
            description:
              '`aggregate` — считает по строкам группы; `scalar` — над значениями.',
            example: FunctionKind.Aggregate,
          }),
          min_args: z
            .int()
            .meta({ description: 'Наименьшее число аргументов.', example: 1 }),
          max_args: z.int().nullable().meta({
            description: 'Наибольшее; null — без предела.',
            example: 2,
          }),
          description: DescriptionSchema,
        }),
      )
      .meta({ description: 'Функции формул: агрегаты и скалярные.' }),
  })
  .meta({
    id: 'FormulaCatalog',
    description: 'Поля и функции для редактора формул.',
  });

export type FormulaCatalog = z.infer<typeof FormulaCatalogSchema>;
