import { defaultAnalysisFilters } from './types';
import type { AnalysisFilters } from './types';

const KEY = 'dealgauge_analysis_filters_v1';

function sanitize(filters: Partial<AnalysisFilters> | null | undefined): AnalysisFilters {
  if (!filters) return defaultAnalysisFilters();
  return {
    matchFuel: filters.matchFuel === true,
    matchDrivetrain: filters.matchDrivetrain === true,
    matchTransmission: filters.matchTransmission === true,
  };
}

export async function loadAnalysisFilters(): Promise<AnalysisFilters> {
  const stored = await browser.storage.local.get(KEY);
  return sanitize(stored?.[KEY] as Partial<AnalysisFilters> | undefined);
}

// Returns the sanitized filters that were stored.
export async function saveAnalysisFilters(filters: AnalysisFilters): Promise<AnalysisFilters> {
  const clean = sanitize(filters);
  await browser.storage.local.set({ [KEY]: clean });
  return clean;
}
