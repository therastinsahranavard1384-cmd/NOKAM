export const money = (value: number): string =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);

export const discountPercent = (price: number, compareAt?: number): number | null =>
  compareAt && compareAt > price ? Math.round(((compareAt - price) / compareAt) * 100) : null;
