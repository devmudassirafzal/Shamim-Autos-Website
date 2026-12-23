/** "4 L", "4 litres" or "500 ml", in litres. Anything else is null. */
export function parseLitres(text: string | undefined): number | null {
  const match = /^\s*(\d+(?:[.,]\d+)?)\s*(l|ltr|litres?|liters?|ml)\s*$/i.exec(text ?? '');
  if (!match) return null;
  const amount = Number(match[1]!.replace(',', '.'));
  return match[2]!.toLowerCase() === 'ml' ? amount / 1000 : amount;
}

/** Bottles needed to fill the engine; never short. An unknown bottle size counts as one bottle. */
export const bottlesNeeded = (litres: number, bottleLitres: number | null) =>
  bottleLitres ? Math.max(1, Math.ceil(litres / bottleLitres - 1e-9)) : 1;
