/** Раздел экрана «Параметры». */
export enum ParameterGroup {
  Tasks = 'tasks',
  Access = 'access',
  Index = 'index',
  Waves = 'waves',
  Notifications = 'notifications',
  Storage = 'storage',
  Contacts = 'contacts',
}

/** Единица значения параметра. */
export enum ParameterUnit {
  Percent = 'percent',
  Seconds = 'seconds',
  Minutes = 'minutes',
  Hours = 'hours',
  Days = 'days',
  Months = 'months',
  Pixels = 'pixels',
  Count = 'count',
  /** Отношение двух цен (2 = «в 2 раза»). */
  Ratio = 'ratio',
}

/** Дополнительный формат строкового параметра (пустая строка допустима всегда). */
export enum ParameterFormat {
  Email = 'email',
  Phone = 'phone',
}

export interface ParameterLabel {
  ru: string;
  uz: string;
  en: string;
}

export interface ParameterMetadata {
  group: ParameterGroup;
  label: ParameterLabel;
  /** Что делает параметр и откуда взято значение (ТЗ, решённые вопросы). */
  description: ParameterLabel;
  unit: ParameterUnit | null;
  min: number | null;
  max: number | null;
  format: ParameterFormat | null;
}

/** Максимальная длина строкового параметра. */
export const PARAMETER_STRING_MAX_LENGTH = 200;
