import { contributions } from './contribution';
import { piRow } from './pi-row.fixture';

describe('SKU contribution to the PI deviation (BE-11.04)', () => {
  /** Пример из макета «Индексы»: X 50 × 8 000/9 000, Y 60 × 6 000/6 000, Z 70 × 7 000/6 000. */
  const rows = [
    piRow('makro', 'x', { our: 8000, competitor: 9000, qty: 50 }),
    piRow('makro', 'y', { our: 6000, competitor: 6000, qty: 60 }),
    piRow('makro', 'z', { our: 7000, competitor: 6000, qty: 70 }),
    piRow('makro', 'missing', { our: 5000, competitor: null, qty: 999 }),
  ];
  const denominator = 50 * 9000 + 60 * 6000 + 70 * 6000;
  const pi = (50 * 8000 + 60 * 6000 + 70 * 7000) / denominator;

  it('contributions of a chain sum up to PI − 1 exactly', () => {
    const result = contributions(rows);
    const sum = result.reduce((total, item) => total + item.contribution, 0);
    expect(sum).toBeCloseTo(pi - 1, 12);
  });

  it('contribution = weight × deviation; sorted by absolute value', () => {
    const result = contributions(rows);
    expect(result.map((item) => item.skuId)).toEqual(['z', 'x', 'y']);
    const [z] = result;
    expect(z?.weight).toBeCloseTo((70 * 6000) / denominator, 12);
    expect(z?.deviation).toBeCloseTo(7000 / 6000 - 1, 12);
    expect(z?.contribution).toBeCloseTo(((7000 - 6000) * 70) / denominator, 12);
    expect(result.find((item) => item.skuId === 'y')?.contribution).toBe(0);
  });

  it('skips SKUs not found at the competitor and keeps chains apart', () => {
    const result = contributions([
      ...rows,
      piRow('havas', 'x', { our: 8000, competitor: 10000, qty: 50 }),
    ]);
    expect(result.some((item) => item.skuId === 'missing')).toBe(false);
    const havas = result.filter((item) => item.chainId === 'havas');
    expect(havas).toHaveLength(1);
    expect(havas[0]?.weight).toBe(1);
    expect(havas[0]?.contribution).toBeCloseTo(8000 / 10000 - 1, 12);
  });
});
