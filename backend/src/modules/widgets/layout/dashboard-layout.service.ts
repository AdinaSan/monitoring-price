import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { Clock } from '../../../common/time/clock';
import type { AdminPrincipal } from '../../access/admin-principal';
import { DashboardLayoutRepository } from './dashboard-layout.repository';
import { DEFAULT_LAYOUTS } from './default-layouts';
import {
  type DashboardLayout,
  type LayoutWidget,
  LayoutWidgetSchema,
  type SaveDashboardLayout,
} from './dto/dashboard-layout.dto';

const StoredWidgetsSchema = z.array(z.unknown());

/**
 * Раскладка дашборда пользователя (BE-7.04): своя или по умолчанию для роли. Сохранённый виджет,
 * который больше не проходит проверку (тип снят, размер запрещён), при чтении отбрасывается.
 * Регион в фильтрах должен быть в зоне видимости пользователя (403 при сохранении).
 */
@Injectable()
export class DashboardLayoutService {
  constructor(
    private readonly repository: DashboardLayoutRepository,
    private readonly clock: Clock,
  ) {}

  async get(admin: AdminPrincipal): Promise<DashboardLayout> {
    const stored = await this.repository.find(admin.userId);
    if (stored === undefined) return this.defaultLayout(admin);
    const parsed = StoredWidgetsSchema.safeParse(stored.widgets);
    const widgets = (parsed.success ? parsed.data : []).flatMap((item) => {
      const widget = LayoutWidgetSchema.safeParse(item);
      return widget.success ? [widget.data] : [];
    });
    return {
      widgets,
      is_default: false,
      updated_at: stored.updatedAt.toISOString(),
    };
  }

  async save(
    admin: AdminPrincipal,
    body: SaveDashboardLayout,
  ): Promise<DashboardLayout> {
    for (const widget of body.widgets) assertRegions(admin, widget);
    const updatedAt = await this.repository.save(
      admin.userId,
      body.widgets,
      this.clock.now(),
    );
    return {
      widgets: body.widgets,
      is_default: false,
      updated_at: updatedAt.toISOString(),
    };
  }

  async reset(admin: AdminPrincipal): Promise<DashboardLayout> {
    await this.repository.remove(admin.userId);
    return this.defaultLayout(admin);
  }

  private defaultLayout(admin: AdminPrincipal): DashboardLayout {
    return {
      widgets: DEFAULT_LAYOUTS[admin.role].map((widget) => ({
        ...widget,
        filters: { ...widget.filters },
      })),
      is_default: true,
      updated_at: null,
    };
  }
}

function assertRegions(admin: AdminPrincipal, widget: LayoutWidget): void {
  if (widget.filters.region_id !== undefined) {
    admin.regionScope.assertRegion(widget.filters.region_id);
  }
}
