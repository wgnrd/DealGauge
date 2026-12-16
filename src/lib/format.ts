export function formatEur(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('de-AT', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(1)}%`;
}

export function confidenceLevel(
  comparablesCount: number,
  hasYear: boolean,
  hasMileage: boolean,
): 'Hoch' | 'Mittel' | 'Niedrig' {
  if (comparablesCount >= 25 && hasYear && hasMileage) return 'Hoch';
  if (comparablesCount >= 10 && (hasYear || hasMileage)) return 'Mittel';
  return 'Niedrig';
}
