import type { Paginated } from '../../../common/dto/pagination.dto';
import { AuditAction, AuditEntity } from '../audit.enums';
import type { AuditEntry } from './audit.dto';

export const AUDIT_PAGE_EXAMPLE: Paginated<AuditEntry> = {
  items: [
    {
      id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a99',
      created_at: '2026-12-06T10:15:00.000Z',
      actor: {
        id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a00',
        full_name: 'Рустам Саидов',
        login: 'r.saidov',
      },
      entity: AuditEntity.Users,
      entity_id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
      action: AuditAction.RoleChange,
      diff: {
        role: { old: 'manager', new: 'approver' },
        region_ids: {
          old: ['0194a1b2-0000-7000-8000-000000000001'],
          new: [
            '0194a1b2-0000-7000-8000-000000000001',
            '0194a1b2-0000-7000-8000-000000000002',
          ],
        },
      },
      ip: '10.0.0.15',
      user_agent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
      request_id: '5b0f8e1c-4a7d-4f62-9c1e-2d3b4a5c6d7e',
    },
  ],
  meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
};
