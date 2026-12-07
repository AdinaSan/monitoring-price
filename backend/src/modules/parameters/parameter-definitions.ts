import {
  type SystemParameterKey,
  type SystemParameterType,
} from '../../common/enums';
import {
  SYSTEM_PARAMETER_DEFAULTS,
  type SystemParameterDefault,
} from '../../database/seeds/data/system-parameters.data';

/** Ключ параметра системы; все ключи засеяны (`SYSTEM_PARAMETER_DEFAULTS`). */
export type ParameterKey = SystemParameterKey;

interface ParameterDefault {
  key: ParameterKey;
  valueType: SystemParameterType;
  value: number | boolean | string;
}

function toDefault(seed: SystemParameterDefault): ParameterDefault {
  return { key: seed.key, valueType: seed.valueType, value: seed.value };
}

/** Значения по умолчанию всех параметров — из сида; суперадмин переопределяет их строкой в таблице. */
export const PARAMETER_DEFAULTS: ReadonlyMap<string, ParameterDefault> =
  new Map(
    SYSTEM_PARAMETER_DEFAULTS.map(toDefault).map((parameter) => [
      parameter.key,
      parameter,
    ]),
  );

/** Сколько живёт кэш параметров в памяти процесса, мс: изменение суперадмином применяется не позже. */
export const PARAMETERS_CACHE_TTL_MS = 30_000;
