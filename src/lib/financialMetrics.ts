import type { FinancialYearPoint, NormalizedFiling } from '../types/filings';

const INR_CRORE = 10_000_000;

/** Extracts starting calendar year from "2021-22" → 2021 */
export function parseFyStartYear(fy: string | null | undefined): number | null {
  if (!fy) return null;
  const match = /^(\d{4})\s*-\s*(\d{2,4})$/.exec(fy.trim());
  if (!match) return null;
  return Number(match[1]);
}

export function formatStartYearToFy(startYear: number): string {
  const nextShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${nextShort}`;
}

export interface FinancialSeriesResult {
  series: FinancialYearPoint[];
  missingYears: string[];
  revisedPairs: { financialYear: string; original: NormalizedFiling; chosen: NormalizedFiling }[];
  multipleFilingYears: { financialYear: string; filings: NormalizedFiling[]; chosen: NormalizedFiling }[];
  unusualMovements: {
    financialYear: string;
    previousFy: string;
    current: FinancialYearPoint;
    previous: FinancialYearPoint;
    pctChange: number;
  }[];
}

/** Threshold for flagging a sharp reported YoY revenue swing (absolute % drop >= 50%) */
const UNUSUAL_DROP_THRESHOLD_PCT = -50;
const UNUSUAL_SURGE_THRESHOLD_PCT = 500;

export function buildFinancialSeries(uniqueFilings: NormalizedFiling[]): FinancialSeriesResult {
  const accountsFilings = uniqueFilings.filter((f) => f.form.toLowerCase() === 'accounts');

  const byFy = new Map<string, NormalizedFiling[]>();
  for (const f of accountsFilings) {
    if (!f.financialYear) continue;
    const list = byFy.get(f.financialYear) ?? [];
    list.push(f);
    byFy.set(f.financialYear, list);
  }

  const revisedPairs: FinancialSeriesResult['revisedPairs'] = [];
  const multipleFilingYears: FinancialSeriesResult['multipleFilingYears'] = [];
  const chosenByFy = new Map<string, { chosen: NormalizedFiling; superseded: NormalizedFiling | null }>();

  for (const [fy, group] of byFy.entries()) {
    if (group.length === 1) {
      chosenByFy.set(fy, { chosen: group[0], superseded: null });
      continue;
    }

    // Sort priority: explicitly revised > latest filing date > highest filing ID
    const ranked = [...group].sort((a, b) => {
      if (a.isRevised !== b.isRevised) return a.isRevised ? -1 : 1;
      if (a.filedTimestamp !== null && b.filedTimestamp !== null && a.filedTimestamp !== b.filedTimestamp) {
        return b.filedTimestamp - a.filedTimestamp;
      }
      return b.id.localeCompare(a.id);
    });

    const chosen = ranked[0];
    const superseded = ranked[1];

    // Mark superseded records so UI & timeline can clearly identify them
    for (const s of ranked.slice(1)) {
      s.supersededById = chosen.id;
    }

    chosenByFy.set(fy, { chosen, superseded });
    multipleFilingYears.push({ financialYear: fy, filings: ranked, chosen });

    if (chosen.isRevised) {
      revisedPairs.push({ financialYear: fy, original: superseded, chosen });
    }
  }

  // Determine continuous FY span from earliest reported to latest reported
  const startYears = [...chosenByFy.keys()]
    .map(parseFyStartYear)
    .filter((y): y is number => y !== null)
    .sort((a, b) => a - b);

  if (startYears.length === 0) {
    return {
      series: [],
      missingYears: [],
      revisedPairs,
      multipleFilingYears,
      unusualMovements: [],
    };
  }

  const minYear = startYears[0];
  const maxYear = startYears[startYears.length - 1];
  const series: FinancialYearPoint[] = [];
  const missingYears: string[] = [];

  for (let year = minYear; year <= maxYear; year++) {
    const fy = formatStartYearToFy(year);
    const entry = chosenByFy.get(fy);

    if (!entry) {
      missingYears.push(fy);
      series.push({
        financialYear: fy,
        sortYear: year,
        hasData: false,
        filingId: null,
        filedIso: null,
        rawDate: null,
        isRevised: false,
        revenueInr: null,
        profitInr: null,
        revenueCrores: null,
        profitCrores: null,
        rawRevenue: null,
        rawProfit: null,
        originalUnit: null,
        profitMarginPct: null,
        yoyRevenueChangePct: null,
        yoyRevenuePreviousFy: null,
        isLoss: false,
        isUnusualMovement: false,
        supersededFiling: null,
      });
      continue;
    }

    const { chosen, superseded } = entry;
    const revInr = chosen.revenueInr;
    const profInr = chosen.profitInr;
    const marginPct =
      revInr !== null && revInr !== 0 && profInr !== null
        ? (profInr / revInr) * 100
        : null;

    series.push({
      financialYear: fy,
      sortYear: year,
      hasData: true,
      filingId: chosen.id,
      filedIso: chosen.filedIso,
      rawDate: chosen.rawDate,
      isRevised: chosen.isRevised,
      revenueInr: revInr,
      profitInr: profInr,
      revenueCrores: revInr !== null ? Number((revInr / INR_CRORE).toFixed(4)) : null,
      profitCrores: profInr !== null ? Number((profInr / INR_CRORE).toFixed(4)) : null,
      rawRevenue: chosen.rawRevenue,
      rawProfit: chosen.rawProfit,
      originalUnit: chosen.originalUnit,
      profitMarginPct: marginPct !== null ? Number(marginPct.toFixed(2)) : null,
      yoyRevenueChangePct: null,
      yoyRevenuePreviousFy: null,
      isLoss: profInr !== null && profInr < 0,
      isUnusualMovement: false,
      supersededFiling: superseded
        ? {
            id: superseded.id,
            filedIso: superseded.filedIso,
            rawRevenue: superseded.rawRevenue,
            rawProfit: superseded.rawProfit,
            originalUnit: superseded.originalUnit,
            revenueInr: superseded.revenueInr,
            profitInr: superseded.profitInr,
          }
        : null,
    });
  }

  // Compute YoY change against previous *reported* financial year (never interpolating missing years)
  const unusualMovements: FinancialSeriesResult['unusualMovements'] = [];
  let lastReported: FinancialYearPoint | null = null;

  for (const point of series) {
    if (!point.hasData) continue;
    if (
      lastReported &&
      lastReported.revenueInr !== null &&
      lastReported.revenueInr > 0 &&
      point.revenueInr !== null
    ) {
      const pct = ((point.revenueInr - lastReported.revenueInr) / lastReported.revenueInr) * 100;
      point.yoyRevenueChangePct = Number(pct.toFixed(2));
      point.yoyRevenuePreviousFy = lastReported.financialYear;

      const isConsecutiveYear = point.sortYear - lastReported.sortYear === 1;
      if (isConsecutiveYear && (pct <= UNUSUAL_DROP_THRESHOLD_PCT || pct >= UNUSUAL_SURGE_THRESHOLD_PCT)) {
        point.isUnusualMovement = true;
        unusualMovements.push({
          financialYear: point.financialYear,
          previousFy: lastReported.financialYear,
          current: point,
          previous: lastReported,
          pctChange: Number(pct.toFixed(2)),
        });
      }
    }
    lastReported = point;
  }

  return { series, missingYears, revisedPairs, multipleFilingYears, unusualMovements };
}
