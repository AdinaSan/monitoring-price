import { z } from 'zod';
import {
  commercialField,
  isCommercialField,
  stripCommercialFields,
} from './commercial-fields';
import { findCommercialFieldsInAppResponses } from './commercial-fields.openapi';

const APP_PREFIX = '/api/v1/app/';

describe('commercial fields (BE-1.07)', () => {
  it.each([
    ['purchase_price', true],
    ['purchase_price_avg', true],
    ['turnover', true],
    ['turnover_sum', true],
    ['sales_volume', true],
    ['sales_volume_kg', true],
    ['shelf_price', false],
    ['purchase_priceless', false],
    ['price', false],
  ])('classifies %s as commercial: %s', (name, expected) => {
    expect(isCommercialField(name)).toBe(expected);
  });

  it('strips commercial fields at any depth and keeps everything else', () => {
    const createdAt = new Date('2026-12-06T10:00:00Z');
    const payload = {
      sku: 'SKU-1',
      shelf_price: 12500,
      purchase_price: 11666.6256,
      created_at: createdAt,
      items: [{ turnover: 10, name: 'a', nested: { sales_volume_kg: 3 } }],
    };

    expect(stripCommercialFields(payload)).toEqual({
      sku: 'SKU-1',
      shelf_price: 12500,
      created_at: createdAt,
      items: [{ name: 'a', nested: {} }],
    });
    expect(payload.purchase_price).toBe(11666.6256);
  });

  it('declares admin commercial fields as optional with a permission note', () => {
    const schema = z.object({
      purchase_price: commercialField(z.number(), 'Закуп, сум.', 1),
    });

    expect(schema.parse({})).toEqual({});
    expect(z.toJSONSchema(schema).required).toBeUndefined();
  });

  it('finds commercial fields in Mini App responses through $ref, arrays and unions', () => {
    const document = {
      paths: {
        '/api/v1/app/tasks/{id}/rows': {
          get: {
            responses: {
              200: {
                content: {
                  'application/json': {
                    schema: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/Row' },
                    },
                  },
                },
              },
            },
          },
        },
        '/api/v1/admin/rows': {
          get: {
            responses: {
              200: {
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/AdminRow' },
                  },
                },
              },
            },
          },
        },
      },
      components: {
        schemas: {
          Row: {
            type: 'object',
            properties: {
              shelf_price: { type: 'integer' },
              meta: { anyOf: [{ $ref: '#/components/schemas/Meta' }] },
            },
          },
          Meta: {
            type: 'object',
            properties: { turnover_sum: { type: 'number' } },
          },
          AdminRow: {
            type: 'object',
            properties: { purchase_price: { type: 'number' } },
          },
        },
      },
    };

    expect(findCommercialFieldsInAppResponses(document, APP_PREFIX)).toEqual([
      { operation: 'GET /api/v1/app/tasks/{id}/rows', field: 'turnover_sum' },
    ]);
  });

  it('returns no violations for a clean or malformed document', () => {
    expect(
      findCommercialFieldsInAppResponses({ paths: {} }, APP_PREFIX),
    ).toEqual([]);
    expect(findCommercialFieldsInAppResponses(null, APP_PREFIX)).toEqual([]);
  });
});
