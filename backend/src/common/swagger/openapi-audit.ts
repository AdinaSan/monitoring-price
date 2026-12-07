/**
 * Аудит полноты OpenAPI (BE-5.15): по нему фронтенд начинает работу без вопросов, поэтому
 * у каждой операции — summary, description, теги, ответ 2xx и ошибки; у каждого поля схемы —
 * описание, у скалярного — пример (или перечень значений). Возвращает список нарушений.
 */

type Json = Readonly<Record<string, unknown>>;

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;
const SCALAR_TYPES = new Set(['string', 'integer', 'number', 'boolean']);
/** Эндпоинты без 4xx: проверки живости и готовности не принимают входа. */
const NO_CLIENT_ERROR_OPERATIONS = new Set([
  'GET /api/v1/health',
  'GET /api/v1/health/ready',
]);

function isJson(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function field(value: Json, key: string): Json {
  const found = value[key];
  return isJson(found) ? found : {};
}

function text(value: Json, key: string): string {
  const found = value[key];
  return typeof found === 'string' ? found : '';
}

function isScalar(schema: Json): boolean {
  const type = schema.type;
  if (typeof type === 'string') return SCALAR_TYPES.has(type);
  if (Array.isArray(type))
    return type.some(
      (item) => typeof item === 'string' && SCALAR_TYPES.has(item),
    );
  return 'anyOf' in schema;
}

/** Файл в multipart-форме: пример значения не имеет смысла. */
const BINARY_FORMAT = 'binary';

function hasExample(schema: Json): boolean {
  if (schema.format === BINARY_FORMAT) return true;
  return ['example', 'examples', 'enum', 'const'].some((key) => key in schema);
}

function auditOperation(key: string, operation: Json): string[] {
  const issues: string[] = [];
  if (text(operation, 'summary') === '') issues.push(`${key}: нет summary`);
  if (text(operation, 'description') === '')
    issues.push(`${key}: нет description`);
  const tags = operation.tags;
  if (!Array.isArray(tags) || tags.length === 0)
    issues.push(`${key}: нет тегов`);
  const codes = Object.keys(field(operation, 'responses'));
  if (!codes.some((code) => code.startsWith('2')))
    issues.push(`${key}: нет ответа 2xx`);
  if (!codes.includes('500')) issues.push(`${key}: не описан 500`);
  if (
    !NO_CLIENT_ERROR_OPERATIONS.has(key) &&
    !codes.some((code) => code.startsWith('4'))
  ) {
    issues.push(`${key}: не описаны ошибки 4xx`);
  }
  return issues;
}

function auditProperties(path: string, schema: Json, issues: string[]): void {
  for (const [name, value] of Object.entries(field(schema, 'properties'))) {
    if (!isJson(value) || '$ref' in value) continue;
    const at = `${path}.${name}`;
    const composed = ['allOf', 'anyOf', 'oneOf'].some((key) => key in value);
    if (text(value, 'description') === '' && !composed)
      issues.push(`${at}: нет описания`);
    if (isScalar(value) && !hasExample(value))
      issues.push(`${at}: нет примера`);
    auditProperties(at, value, issues);
    const items = value.items;
    if (isJson(items)) auditProperties(`${at}[]`, items, issues);
  }
}

export function auditOpenApi(document: Json): string[] {
  const issues: string[] = [];
  for (const [path, item] of Object.entries(field(document, 'paths'))) {
    if (!isJson(item)) continue;
    for (const method of HTTP_METHODS) {
      const operation = item[method];
      if (isJson(operation))
        issues.push(
          ...auditOperation(`${method.toUpperCase()} ${path}`, operation),
        );
    }
  }
  for (const [name, schema] of Object.entries(
    field(field(document, 'components'), 'schemas'),
  )) {
    if (isJson(schema)) auditProperties(name, schema, issues);
  }
  return issues;
}
