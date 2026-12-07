/**
 * Картинки фото для мока: SVG «полка с товаром и ценником» как data-URI, без сети.
 * Цвета — палитра мока (картинки приходят с бэкенда, токены дизайн-системы к ним не относятся).
 */
const VIEW_WIDTH = 300;
const VIEW_HEIGHT = 400;
const SHELF_Y = 300;
const TAG_Y = 324;
const PRODUCT_GAP = 10;

const BACKDROPS = ["#e6e7e9", "#efeff1"] as const;
const BODIES = ["#f2b84b", "#ffffff", "#c9d7ee", "#e8c9c9", "#d6e8d2"] as const;
const TOPS = ["#b9792a", "#6a8fd0", "#a3a5a8", "#b95f5f", "#6aa064"] as const;
const SHAPES = [
  { width: 50, height: 150, radius: 16 },
  { width: 56, height: 120, radius: 4 },
  { width: 70, height: 110, radius: 4 },
  { width: 64, height: 120, radius: 4 },
] as const;
const PRICE_TAG_SPAN = 29;
const PRICE_TAG_MIN_X = 24;
const PRICE_TAG_RANGE = 120;
const SHIFT_STEP = 17;
const SHIFT_RANGE = 40;
const SHIFT_BASE = 30;

function groupDigits(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** Детерминированное фото по номеру «ракурса» и цене на ценнике. */
export function photoDataUri(look: number, price: number | null): string {
  const shape = SHAPES[look % SHAPES.length] ?? SHAPES[0];
  const body = BODIES[look % BODIES.length] ?? BODIES[0];
  const top = TOPS[look % TOPS.length] ?? TOPS[0];
  const parts: string[] = [
    `<rect width="${VIEW_WIDTH}" height="${VIEW_HEIGHT}" fill="${BACKDROPS[look % BACKDROPS.length] ?? BACKDROPS[0]}"/>`,
    `<rect width="${VIEW_WIDTH}" height="92" fill="#d3d4d7"/>`,
    `<rect y="${SHELF_Y}" width="${VIEW_WIDTH}" height="14" fill="#9b9ca0"/>`,
  ];
  for (
    let x = ((look * SHIFT_STEP) % SHIFT_RANGE) - SHIFT_BASE;
    x < VIEW_WIDTH;
    x += shape.width + PRODUCT_GAP
  ) {
    const y = SHELF_Y - shape.height;
    parts.push(
      `<rect x="${x}" y="${y}" width="${shape.width}" height="${shape.height}" rx="${shape.radius}" fill="${body}"/>`,
      `<rect x="${x}" y="${y}" width="${shape.width}" height="14" rx="4" fill="${top}"/>`,
    );
  }
  const tagX = PRICE_TAG_MIN_X + ((look * PRICE_TAG_SPAN) % PRICE_TAG_RANGE);
  parts.push(
    `<rect x="${tagX - 10}" y="${TAG_Y}" width="140" height="48" rx="3" fill="#ffffff"/>`,
    `<rect x="${tagX - 10}" y="${TAG_Y}" width="140" height="8" rx="2" fill="#d32f37"/>`,
  );
  if (price !== null) {
    parts.push(
      `<text x="${tagX}" y="360" font-size="22" font-weight="700" fill="#000000" font-family="sans-serif">${groupDigits(price)}</text>`,
    );
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}">${parts.join("")}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
