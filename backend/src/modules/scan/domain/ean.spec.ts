import { canonicalCatalogEan, parseCanonicalEan } from './ean';

describe('parseCanonicalEan', () => {
  it.each(['4780098765437', '4780000000403', '0123456789012', '46009333'])(
    'accepts EAN with a valid check digit: %s',
    (ean) => {
      expect(parseCanonicalEan(ean)).toBe(ean);
    },
  );

  it('accepts UPC-A already expanded to EAN-13 with a leading zero', () => {
    expect(parseCanonicalEan('0036000291452')).toBe('0036000291452');
  });

  it.each([
    ['wrong check digit EAN-13', '4780098765430'],
    ['wrong check digit EAN-8', '46009334'],
    ['UPC-A, 12 digits (client must prepend 0)', '036000291452'],
    ['14 digits', '47800987654370'],
    ['7 digits', '4600933'],
    ['letters', '47800987654a7'],
    ['spaces inside', '4780 098765437'],
    ['empty', ''],
  ])('rejects %s', (_name, raw) => {
    expect(parseCanonicalEan(raw)).toBeNull();
  });
});

describe('canonicalCatalogEan', () => {
  it('keeps EAN-13 and EAN-8 as is', () => {
    expect(canonicalCatalogEan('4780098765437')).toBe('4780098765437');
    expect(canonicalCatalogEan('46009333')).toBe('46009333');
  });

  it('adds a leading zero to UPC-A (12 digits)', () => {
    expect(canonicalCatalogEan('036000291452')).toBe('0036000291452');
  });

  it('strips non-digits before comparing', () => {
    expect(canonicalCatalogEan(' 4780-0987-65437 ')).toBe('4780098765437');
  });

  it.each([null, '', '12345', '47800987654370', 'abc'])(
    'returns null for %p',
    (raw) => {
      expect(canonicalCatalogEan(raw)).toBeNull();
    },
  );
});
