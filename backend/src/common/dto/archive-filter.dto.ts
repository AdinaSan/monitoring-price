import { z } from 'zod';

/** Какие записи справочника показывать: действующие, архивные или все. */
export enum ArchiveFilter {
  Active = 'active',
  Archived = 'archived',
  All = 'all',
}

export const ArchiveFilterSchema = z
  .enum(ArchiveFilter)
  .default(ArchiveFilter.Active)
  .meta({
    description:
      'Архив: `active` — только действующие (по умолчанию), `archived` — только архивные, `all` — все.',
    example: ArchiveFilter.Active,
  });
