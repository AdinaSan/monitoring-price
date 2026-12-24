import { BASKET_LIMITS } from '../baskets.constants';
import { basketCodeBase, freeBasketCode } from './basket-code';

describe('basket code from its name', () => {
  it('keeps latin names and transliterates Cyrillic and Uzbek letters', () => {
    expect(basketCodeBase('KVI')).toBe('KVI');
    expect(basketCodeBase('First Price')).toBe('FIRST_PRICE');
    expect(basketCodeBase('Новый год — акция')).toBe('NOVYY_GOD_AKTSIYA');
    expect(basketCodeBase('Yoğ va şakar')).toBe('YOG_VA_SAKAR');
  });

  it('always gives a valid code', () => {
    for (const name of ['2026 промо', '!!!', '   ', 'Ж'.repeat(80)]) {
      const code = basketCodeBase(name);
      expect(code).toMatch(BASKET_LIMITS.CODE_PATTERN);
      expect(code.length).toBeLessThanOrEqual(
        BASKET_LIMITS.CODE_MAX_LENGTH - 4,
      );
    }
    expect(basketCodeBase('!!!')).toBe('BASKET');
    expect(basketCodeBase('2026 промо')).toBe('B2026_PROMO');
  });

  it('adds a number when the code is taken', () => {
    expect(freeBasketCode('KVI', new Set())).toBe('KVI');
    expect(freeBasketCode('KVI', new Set(['KVI']))).toBe('KVI_2');
    expect(freeBasketCode('KVI', new Set(['KVI', 'KVI_2', 'KVI_3']))).toBe(
      'KVI_4',
    );
  });
});
