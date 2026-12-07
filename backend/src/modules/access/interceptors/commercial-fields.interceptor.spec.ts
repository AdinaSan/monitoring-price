import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { firstValueFrom, of } from 'rxjs';
import { ApiAudience, AUDIENCE_METADATA } from '../../../common/http/audience';
import { attachAdminPrincipal } from '../../access/admin-principal';
import { permissionsOf } from '../../access/permission-matrix';
import { Permission } from '../../access/permission.enum';
import { RegionScope } from '../../access/region-scope';
import { UserRole } from '../../../common/enums';
import { CommercialFieldsInterceptor } from './commercial-fields.interceptor';

const PAYLOAD = {
  sku: 'SKU-1',
  shelf_price: 12500,
  purchase_price: 11666.6256,
  turnover: 10,
};

class AdminFixture {
  handler(): void {
    // Метод-заглушка: на нём только метаданные аудитории.
  }
}
Reflect.defineMetadata(AUDIENCE_METADATA, ApiAudience.Admin, AdminFixture);

function run(
  url: string,
  permissions?: ReadonlySet<Permission>,
): Promise<unknown> {
  const request = { originalUrl: url };
  if (permissions) {
    attachAdminPrincipal(request, {
      userId: 'u',
      sessionId: 's',
      role: UserRole.Manager,
      permissions,
      regionScope: RegionScope.all(),
    });
  }
  const context = new ExecutionContextHost(
    [request, {}],
    AdminFixture,
    AdminFixture.prototype.handler,
  );
  const interceptor = new CommercialFieldsInterceptor(new Reflector());
  return firstValueFrom(
    interceptor.intercept(context, { handle: () => of(PAYLOAD) }),
  );
}

describe('CommercialFieldsInterceptor (BE-1.07)', () => {
  it('keeps commercial fields for an admin with purchase_price.view', async () => {
    await expect(
      run('/api/v1/admin/rows', permissionsOf(UserRole.Super)),
    ).resolves.toEqual(PAYLOAD);
  });

  it('strips them for an admin without the permission', async () => {
    const withoutPermission = new Set([Permission.ReviewView]);

    await expect(run('/api/v1/admin/rows', withoutPermission)).resolves.toEqual(
      {
        sku: 'SKU-1',
        shelf_price: 12500,
      },
    );
  });

  it('always strips them on Mini App routes, whatever the metadata says', async () => {
    await expect(
      run('/api/v1/app/rows', permissionsOf(UserRole.Super)),
    ).resolves.toEqual({
      sku: 'SKU-1',
      shelf_price: 12500,
    });
  });

  it('strips them when there is no principal at all', async () => {
    await expect(run('/api/v1/admin/rows')).resolves.toEqual({
      sku: 'SKU-1',
      shelf_price: 12500,
    });
  });
});
