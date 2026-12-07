import { HttpStatus } from '@nestjs/common';
import { ChainKind } from '../../src/common/enums';
import type { AdminFixtures } from '../fixtures/admin-fixtures';
import { type HttpMethod, idOf } from './admin-http';
import type request from 'supertest';

type Call = (
  method: HttpMethod,
  path: string,
  cookie: string,
  body?: object,
) => request.Test;

export interface LocationsFixture {
  tashkentCity: string;
  samarkandCity: string;
  makro: string;
  bazaar: string;
  tashkentShop: string;
  samarkandBazaar: string;
  ourTashkent: string;
  ourSamarkand: string;
}

async function create(
  call: Call,
  cookie: string,
  path: string,
  body: object,
): Promise<string> {
  return idOf(
    (await call('post', path, cookie, body).expect(HttpStatus.CREATED)).body,
  );
}

/** Города, сети, маркеты и наши магазины двух регионов, созданные через API суперадмином. */
export async function seedLocations(
  call: Call,
  cookie: string,
  regions: AdminFixtures['regions'],
): Promise<LocationsFixture> {
  const tashkentCity = await create(call, cookie, '/cities', {
    region_id: regions.tashkent,
    name_ru: 'Ташкент',
  });
  const samarkandCity = await create(call, cookie, '/cities', {
    region_id: regions.samarkand,
    name_ru: 'Самарканд',
  });
  const makro = await create(call, cookie, '/chains', {
    name: 'Makro',
    kind: ChainKind.Chain,
  });
  const bazaar = await create(call, cookie, '/chains', {
    name: 'Чиланзарский базар',
    kind: ChainKind.Bazaar,
  });
  return {
    tashkentCity,
    samarkandCity,
    makro,
    bazaar,
    tashkentShop: await create(call, cookie, '/stores', {
      chain_id: makro,
      city_id: tashkentCity,
      name: 'Makro Юнусабад',
    }),
    samarkandBazaar: await create(call, cookie, '/stores', {
      chain_id: bazaar,
      city_id: samarkandCity,
      name: 'Сиёб',
    }),
    ourTashkent: await create(call, cookie, '/our-stores', {
      code: 'k097',
      name: 'Korzinka Чиланзар',
      city_id: tashkentCity,
    }),
    ourSamarkand: await create(call, cookie, '/our-stores', {
      code: 'K200',
      name: 'Korzinka Самарканд',
      city_id: samarkandCity,
    }),
  };
}
