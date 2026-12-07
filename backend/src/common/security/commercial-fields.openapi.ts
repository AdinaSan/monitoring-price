import { isRecord } from '../utils/is-record';
import { isCommercialField } from './commercial-fields';

const SCHEMA_REF_PREFIX = '#/components/schemas/';
const NESTED_SCHEMA_KEYS = ['items', 'additionalProperties', 'not'] as const;
const COMPOSED_SCHEMA_KEYS = ['allOf', 'anyOf', 'oneOf'] as const;

/** Нарушение: коммерческое поле в ответе маршрута Mini App. */
export interface CommercialFieldViolation {
  operation: string;
  field: string;
}

/**
 * Ищет коммерческие поля (закупка, оборот, объём продаж) в схемах ответов маршрутов
 * с префиксом `appPathPrefix` (Mini App). Проходит `$ref`, массивы, `allOf/anyOf/oneOf`.
 * Пустой результат — контракт Mini App чист (BE-1.07).
 */
export function findCommercialFieldsInAppResponses(
  document: unknown,
  appPathPrefix: string,
): CommercialFieldViolation[] {
  if (!isRecord(document) || !isRecord(document.paths)) {
    return [];
  }
  const components = isRecord(document.components) ? document.components : {};
  const schemas = isRecord(components.schemas) ? components.schemas : {};
  const violations: CommercialFieldViolation[] = [];

  for (const [path, item] of Object.entries(document.paths)) {
    if (!path.startsWith(appPathPrefix) || !isRecord(item)) {
      continue;
    }
    for (const [method, operation] of Object.entries(item)) {
      const fields = new Set<string>();
      collectResponseSchemas(operation).forEach((schema) => {
        collectFields(schema, schemas, new Set(), fields);
      });
      for (const field of fields) {
        if (isCommercialField(field)) {
          violations.push({
            operation: `${method.toUpperCase()} ${path}`,
            field,
          });
        }
      }
    }
  }
  return violations;
}

function collectResponseSchemas(operation: unknown): unknown[] {
  if (!isRecord(operation) || !isRecord(operation.responses)) {
    return [];
  }
  return Object.values(operation.responses).flatMap((response) => {
    if (!isRecord(response) || !isRecord(response.content)) {
      return [];
    }
    return Object.values(response.content).map((media) =>
      isRecord(media) ? media.schema : undefined,
    );
  });
}

function collectFields(
  schema: unknown,
  schemas: Record<string, unknown>,
  visitedRefs: Set<string>,
  fields: Set<string>,
): void {
  if (!isRecord(schema)) {
    return;
  }
  if (typeof schema.$ref === 'string') {
    const name = schema.$ref.replace(SCHEMA_REF_PREFIX, '');
    if (!visitedRefs.has(name)) {
      visitedRefs.add(name);
      collectFields(schemas[name], schemas, visitedRefs, fields);
    }
    return;
  }
  if (isRecord(schema.properties)) {
    for (const [name, property] of Object.entries(schema.properties)) {
      fields.add(name);
      collectFields(property, schemas, visitedRefs, fields);
    }
  }
  for (const key of NESTED_SCHEMA_KEYS) {
    collectFields(schema[key], schemas, visitedRefs, fields);
  }
  for (const key of COMPOSED_SCHEMA_KEYS) {
    const variants = schema[key];
    if (Array.isArray(variants)) {
      variants.forEach((variant) => {
        collectFields(variant, schemas, visitedRefs, fields);
      });
    }
  }
}
