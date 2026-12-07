import type { components } from "@pm/api-client";

/** Типы входа оператора — прямо из OpenAPI backend (`@pm/api-client`), руками не дублируются. */
type Schemas = components["schemas"];

export type AppSession = Schemas["AppSession"];
export type AppOperator = Schemas["AppOperator"];
export type AppRegion = Schemas["Region"];
export type AppLanguage = Schemas["UpdateAppLanguageRequest"]["language"];
