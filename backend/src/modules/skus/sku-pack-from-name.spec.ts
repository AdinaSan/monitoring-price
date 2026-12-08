import { PackUnit } from '../../common/enums';
import { packFromName } from './sku-pack-from-name';

const G = PackUnit.Gram;
const KG = PackUnit.Kilogram;
const ML = PackUnit.Milliliter;
const L = PackUnit.Liter;

describe('packFromName (Q-46: pack only in the SKU name)', () => {
  it.each([
    ['Hydrolife_Вода Eco без газа 1,5л [6]*', 1.5, L],
    ['Вода минер.Chortoq п/б 1.5л', 1.5, L],
    ['Чай холод.Fuse Tea Манго-Ромашка п/б1,5л', 1.5, L],
    ['МАСЛО ОЛЕЙНА ПОДСОЛНЕЧНОЕ 1Л', 1, L],
    ['Энергетик напиток Red Bull ж/б 250мл', 250, ML],
    ['Энерг.напиток Flash 450мл*', 450, ML],
    ['Чипсы Lays Max Сыр 140гр*', 140, G],
    ['Мука Turon пшеничная в/сорт 2кг*', 2, KG],
    ['Шок.батончик KitKat Chunky 2pack 64г', 64, G],
    ['Каймак Доброе дерев.утро 35%200гр', 200, G],
    ['Кефир Musaffo 2,5% 900г', 900, G],
    ['Maccoffee 3в1 20гр', 20, G],
    ['Chococream ш/орх.300гр*', 300, G],
    ['Bonduelle_Молодая Кукуруза ж/б 340гр [12', 340, G],
    ['ANDALUS_В/К_Докторская 500гр ± 20гр', 500, G],
    ['TIM_Сосиски говяжьи (Радуга) 700гр ± 20г', 700, G],
    ['Колбаса П/К Asl Baraka Фаровон 500±20г', 500, G],
    ['ROZMETOV_П/К_Асл Фарход 200гр±20гр*', 200, G],
    ['Сыр Pure Milky гауда 45% вес', 1, KG],
    ['ЩП_Сыр Алиса со вкус.топ.молока 50%,вес', 1, KG],
  ])('%s → %d %s', (name, qty, unit) => {
    expect(packFromName(name)).toEqual({ qty, unit });
  });

  it.each([
    'Nescafe 3 в 1 крепкий',
    'Йогурт пит.Actimel Kids клуб.банан 2,5%*',
    "Lay's Краб",
    'Весна 2026',
  ])('does not guess: %s', (name) => {
    expect(packFromName(name)).toBeNull();
  });
});
