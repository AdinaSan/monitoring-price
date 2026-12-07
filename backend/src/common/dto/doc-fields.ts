import { z } from 'zod';

/** Пример UUID v7 для Swagger, когда у поля нет более говорящего значения. */
export const EXAMPLE_UUID = '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01';

/** Id сущности с описанием и примером (BE-5.15: у каждого поля — описание и пример). */
export const idField = (description: string, example: string = EXAMPLE_UUID) =>
  z.uuid().meta({ description, example });

/** Необязательная ссылка на сущность: null — нет. */
export const nullableIdField = (description: string) =>
  z.uuid().nullable().meta({ description, example: null });
