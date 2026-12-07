import {
  formatManualSkuCode,
  isManualSkuCode,
  isPackConsistent,
  isValidEan,
  isValidImportedCode,
} from './sku-rules';

describe('isValidEan', () => {
  it.each(['4780012345011', '4006381333931', '96385074', '73513537'])(
    'accepts %s',
    (ean) => {
      expect(isValidEan(ean)).toBe(true);
    },
  );

  it.each([
    ['wrong checksum', '4006381333932'],
    ['wrong length', '400638133393'],
    ['letters', '40063813339AB'],
    ['empty', ''],
    ['EAN-8 wrong checksum', '96385075'],
  ])('rejects %s', (_label, ean) => {
    expect(isValidEan(ean)).toBe(false);
  });
});

describe('manual codes', () => {
  it('pads the sequence value to six digits', () => {
    expect(formatManualSkuCode(1)).toBe('M-000001');
    expect(formatManualSkuCode(123)).toBe('M-000123');
    expect(formatManualSkuCode(1_234_567)).toBe('M-1234567');
  });

  it('recognises manual codes and rejects them for imports', () => {
    expect(isManualSkuCode('m-000001')).toBe(true);
    expect(isValidImportedCode('M-000001')).toBe(false);
    expect(isValidImportedCode('101010102-00005')).toBe(true);
    expect(isValidImportedCode('104 233')).toBe(false);
  });
});

describe('isPackConsistent', () => {
  it('requires quantity and unit together', () => {
    expect(isPackConsistent(null, null)).toBe(true);
    expect(isPackConsistent(1.5, 'l')).toBe(true);
    expect(isPackConsistent(1.5, null)).toBe(false);
    expect(isPackConsistent(null, 'kg')).toBe(false);
  });
});
