import { PAGINATION } from '../constants/pagination.constants';
import {
  PaginationQuerySchema,
  toPaginationMeta,
  toPaginationOffset,
} from './pagination.dto';

describe('pagination', () => {
  it('applies defaults to an empty query', () => {
    expect(PaginationQuerySchema.parse({})).toEqual({
      page: PAGINATION.FIRST_PAGE,
      page_size: PAGINATION.DEFAULT_PAGE_SIZE,
    });
  });

  it('rejects a page size above the limit', () => {
    const result = PaginationQuerySchema.safeParse({
      page_size: String(PAGINATION.MAX_PAGE_SIZE + 1),
    });

    expect(result.success).toBe(false);
  });

  it('computes meta and offset', () => {
    const query = { page: 3, page_size: 20 };

    expect(toPaginationMeta(query, 41)).toEqual({
      page: 3,
      page_size: 20,
      total: 41,
      total_pages: 3,
    });
    expect(toPaginationOffset(query)).toBe(40);
  });

  it('returns zero pages for an empty list', () => {
    expect(toPaginationMeta({ page: 1, page_size: 20 }, 0).total_pages).toBe(0);
  });
});
