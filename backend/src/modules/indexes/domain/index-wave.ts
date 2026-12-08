/** Откуда данные волны: сбор операторами или загрузка прошлой волны из Excel (BE-11.04). */
export enum WaveSource {
  Collected = 'collected',
  Imported = 'imported',
}

/** Волна для индексов: собранная (`waves`) или загруженная из Excel (`history_waves`). */
export interface IndexWave {
  id: string;
  basketId: string;
  isoYear: number;
  number: number;
  startsAt: Date;
  source: WaveSource;
  /** Регион загруженной волны; у собранной — null (все регионы). */
  regionId: string | null;
}
