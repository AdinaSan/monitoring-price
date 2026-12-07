import { compileFormula } from '../formula';
import { METRIC_CODE_PATTERN } from '../dto/metric.dto';
import { STANDARD_METRICS } from './standard-metrics';

/** Новый узбекский алфавит: без oʻ/gʻ (ʻ), Sh/Ch и других апострофов. */
const UZ_WRONG_APOSTROPHE = /[ʻ'`‘’]|[sScC][hH]/;
const CYRILLIC = /[А-Яа-яЁё]/;

describe('standard metrics from the spec (BE-5.17)', () => {
  it.each(STANDARD_METRICS.map((metric) => [metric.code, metric] as const))(
    '%s compiles, has a valid code and names in 3 languages',
    (code, metric) => {
      expect(() => compileFormula(metric.formula)).not.toThrow();
      expect(METRIC_CODE_PATTERN.test(code)).toBe(true);
      expect(UZ_WRONG_APOSTROPHE.test(metric.name.uz)).toBe(false);
      expect(CYRILLIC.test(metric.name.uz)).toBe(false);
      expect(CYRILLIC.test(metric.name.en)).toBe(false);
    },
  );

  it('codes are unique', () => {
    const codes = STANDARD_METRICS.map((metric) => metric.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});
