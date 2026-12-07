import type { ParameterGroup, ParameterKey, SystemParameter } from "../types";

type Unit = SystemParameter["unit"];
type Kind = SystemParameter["value_type"];
type Format = SystemParameter["format"];

export interface ParamDef {
  key: ParameterKey;
  group: ParameterGroup;
  names: readonly [ru: string, uz: string, en: string];
  description: string;
  type: Kind;
  value: number | boolean | string;
  unit?: Unit;
  min?: number;
  max?: number;
  format?: Format;
}
