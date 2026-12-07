import { PackUnit } from '../../../common/enums';
import { parsePack } from './pack-parser';

describe('parsePack', () => {
  it.each([
    ['Hydrolife_Вода Eco без газа 1,5л [6]*', 1.5, PackUnit.Liter],
    ['Каймак Доброе дерев.утро 35%200гр', 200, PackUnit.Gram],
    ['Яйца 365kun 2й-сорт 30шт***', 30, PackUnit.Piece],
    ['Шок.плитка Алёнка мол с миндалем 90г*', 90, PackUnit.Gram],
    ['Масло подсолнечное Milter 1л***', 1, PackUnit.Liter],
    ['Куриное филе Arzon, вес***', 1, PackUnit.Kilogram],
  ])('%s -> %s %s', (name, qty, unit) => {
    expect(parsePack(name)).toEqual({ qty, unit });
  });

  it('returns null when the name has no pack size', () => {
    expect(parsePack('Nescafe 3 в 1 классик')).toBeNull();
    expect(parsePack('Трусики Huggies Elite Soft 4*21')).toBeNull();
  });
});
