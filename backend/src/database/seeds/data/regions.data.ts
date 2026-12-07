/** Регион для сида: код ISO 3166-2:UZ и название на трёх языках (узбекский — латиница). */
export interface RegionSeed {
  code: string;
  nameRu: string;
  nameUz: string;
  nameEn: string;
}

/**
 * Регионы Узбекистана: город Ташкент, Республика Каракалпакстан и 12 областей.
 * Порядок массива = sort_order: Ташкент первым (пилот — ТЗ §13), дальше по алфавиту (RU).
 */
export const REGION_SEEDS: readonly RegionSeed[] = [
  {
    code: 'UZ-TK',
    nameRu: 'г. Ташкент',
    nameUz: 'Toshkent shahri',
    nameEn: 'Tashkent City',
  },
  {
    code: 'UZ-AN',
    nameRu: 'Андижанская область',
    nameUz: 'Andijon viloyati',
    nameEn: 'Andijan Region',
  },
  {
    code: 'UZ-BU',
    nameRu: 'Бухарская область',
    nameUz: 'Buxoro viloyati',
    nameEn: 'Bukhara Region',
  },
  {
    code: 'UZ-JI',
    nameRu: 'Джизакская область',
    nameUz: 'Jizzax viloyati',
    nameEn: 'Jizzakh Region',
  },
  {
    code: 'UZ-QR',
    nameRu: 'Республика Каракалпакстан',
    nameUz: 'Qoraqalpogʻiston Respublikasi',
    nameEn: 'Republic of Karakalpakstan',
  },
  {
    code: 'UZ-QA',
    nameRu: 'Кашкадарьинская область',
    nameUz: 'Qashqadaryo viloyati',
    nameEn: 'Kashkadarya Region',
  },
  {
    code: 'UZ-NW',
    nameRu: 'Навоийская область',
    nameUz: 'Navoiy viloyati',
    nameEn: 'Navoi Region',
  },
  {
    code: 'UZ-NG',
    nameRu: 'Наманганская область',
    nameUz: 'Namangan viloyati',
    nameEn: 'Namangan Region',
  },
  {
    code: 'UZ-SA',
    nameRu: 'Самаркандская область',
    nameUz: 'Samarqand viloyati',
    nameEn: 'Samarkand Region',
  },
  {
    code: 'UZ-SI',
    nameRu: 'Сырдарьинская область',
    nameUz: 'Sirdaryo viloyati',
    nameEn: 'Syrdarya Region',
  },
  {
    code: 'UZ-SU',
    nameRu: 'Сурхандарьинская область',
    nameUz: 'Surxondaryo viloyati',
    nameEn: 'Surkhandarya Region',
  },
  {
    code: 'UZ-TO',
    nameRu: 'Ташкентская область',
    nameUz: 'Toshkent viloyati',
    nameEn: 'Tashkent Region',
  },
  {
    code: 'UZ-FA',
    nameRu: 'Ферганская область',
    nameUz: 'Fargʻona viloyati',
    nameEn: 'Fergana Region',
  },
  {
    code: 'UZ-XO',
    nameRu: 'Хорезмская область',
    nameUz: 'Xorazm viloyati',
    nameEn: 'Khorezm Region',
  },
];
