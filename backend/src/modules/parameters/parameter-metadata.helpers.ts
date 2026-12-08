import {
  type ParameterFormat,
  type ParameterGroup,
  type ParameterLabel,
  type ParameterMetadata,
  type ParameterUnit,
} from './parameter-metadata.types';

export interface Options {
  unit?: ParameterUnit;
  min?: number;
  max?: number;
  format?: ParameterFormat;
}

export function meta(
  group: ParameterGroup,
  label: ParameterLabel,
  description: ParameterLabel,
  options: Options = {},
): ParameterMetadata {
  return {
    group,
    label,
    description,
    unit: options.unit ?? null,
    min: options.min ?? null,
    max: options.max ?? null,
    format: options.format ?? null,
  };
}

export const MINUTES_PER_DAY = 1440;
export const MAX_PHOTO_RETENTION_MONTHS = 120;
