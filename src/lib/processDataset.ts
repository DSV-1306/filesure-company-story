import type {
  CompanyProfile,
  ExecutiveMetrics,
  ProcessedDataset,
} from '../types/filings';
import { parseDatasetObject } from './parseFilings';
import { deduplicateAndSort, normalizeSingleRecord } from './normalizeFilings';
import { buildFinancialSeries } from './financialMetrics';
import { buildTimeline, extractFundingAndLoans, extractLeadershipAndOwnership } from './companyEvents';
import { detectDataQualityIssues } from './dataQuality';
import {
  formatDateDisplay,
  formatInrCompact,
  formatPercent,
  inferCompanyType,
} from './formatters';

function buildEmptyDataset(error: string | null): ProcessedDataset {
  return {
    isValid: error === null,
    parseError: error,
    profile: {
      companyName: null,
      cin: null,
      status: null,
      sourceNote: null,
      companyType: null,
      incorporationDateIso: null,
      incorporationFilingId: null,
      initialCapitalInr: null,
      summaryParagraph: '',
      atAGlanceBullets: [],
    },
    metrics: {
      latestFy: null,
      previousFy: null,
      latestRevenueInr: null,
      latestProfitInr: null,
      latestMarginPct: null,
      yoyRevenueChangePct: null,
      yoyRevenueIsGapComparison: false,
      rawFilingCount: 0,
      uniqueFilingCount: 0,
      duplicateCount: 0,
      financialYearsWithAccounts: 0,
      missingFinancialYears: [],
      firstFilingDateIso: null,
      latestFilingDateIso: null,
      incorporationDateIso: null,
      companyType: null,
      totalIssues: 0,
      highSeverityIssues: 0,
      unresolvedIssues: 0,
      dataQualityScoreNote: '',
    },
    rawFilingCount: 0,
    uniqueFilings: [],
    allNormalizedFilings: [],
    duplicateGroups: [],
    malformedRecords: [],
    financialSeries: [],
    accountFilingsAll: [],
    timeline: [],
    directors: [],
    directorEvents: [],
    shareholders: [],
    equityEvents: [],
    loans: [],
    totalEquityRecordedInr: null,
    totalLoansRegisteredInr: null,
    issues: [],
    wasSourceUnsorted: false,
  };
}

/**
 * Single orchestration entry point converting raw JSON into a verified,
 * UI-ready corporate intelligence dataset.
 */
export function processCompanyDataset(rawInput: unknown): ProcessedDataset {
  const parsed = parseDatasetObject(rawInput);
  if (!parsed.ok) {
    return buildEmptyDataset(parsed.error);
  }

  const allNormalized = parsed.records.map(({ rawIndex, record }) =>
    normalizeSingleRecord(rawIndex, record),
  );

  const { uniqueFilings, duplicateGroups, wasSourceUnsorted } = deduplicateAndSort(allNormalized);
  const financialResult = buildFinancialSeries(uniqueFilings);
  const { directors, directorEvents, shareholders } = extractLeadershipAndOwnership(uniqueFilings);
  const { equityEvents, loans, totalEquityRecordedInr, totalLoansRegisteredInr } =
    extractFundingAndLoans(uniqueFilings);
  const timeline = buildTimeline(uniqueFilings, loans);

  const issues = detectDataQualityIssues({
    allNormalized,
    uniqueFilings,
    duplicateGroups,
    malformedRecords: parsed.malformed,
    financialResult,
    loans,
    wasSourceUnsorted,
    companyCin: parsed.cin,
    companyStatus: parsed.status,
  });

  // Derive executive metrics dynamically from processed data
  const reportedSeries = financialResult.series.filter((p) => p.hasData);
  const latestFy = reportedSeries.length > 0 ? reportedSeries[reportedSeries.length - 1] : null;
  const previousFy = reportedSeries.length > 1 ? reportedSeries[reportedSeries.length - 2] : null;
  const earliestFy = reportedSeries.length > 0 ? reportedSeries[0] : null;

  const incFiling = uniqueFilings.find((f) => f.form.toLowerCase() === 'incorporation') ?? null;
  const datedFilings = uniqueFilings.filter((f) => f.filedIso !== null);
  const firstFilingDateIso = datedFilings.length > 0 ? datedFilings[0].filedIso : null;
  const latestFilingDateIso =
    datedFilings.length > 0 ? datedFilings[datedFilings.length - 1].filedIso : null;

  const companyType = inferCompanyType(parsed.companyName);
  const duplicateCount = duplicateGroups.reduce((sum, g) => sum + g.duplicateFilings.length, 0);
  const highSeverityIssues = issues.filter((i) => i.severity === 'high').length;
  const unresolvedIssues = issues.filter((i) => i.unresolved).length;

  const yoyGap =
    latestFy !== null && previousFy !== null && latestFy.sortYear - previousFy.sortYear > 1;

  // Build concise, factual narrative summary strictly from source records
  const summaryParts: string[] = [];
  if (parsed.companyName) {
    if (incFiling?.filedIso) {
      summaryParts.push(
        `Incorporated on ${formatDateDisplay(incFiling.filedIso)}${incFiling.capitalInr !== null ? ` with ${formatInrCompact(incFiling.capitalInr)} initial capital` : ''}, ${parsed.companyName} has ${uniqueFilings.length} unique MCA filing${uniqueFilings.length === 1 ? '' : 's'} spanning ${firstFilingDateIso?.slice(0, 4) ?? '—'} to ${latestFilingDateIso?.slice(0, 4) ?? '—'}.`,
      );
    } else {
      summaryParts.push(
        `${parsed.companyName} has ${uniqueFilings.length} unique filing${uniqueFilings.length === 1 ? '' : 's'} available in this dataset.`,
      );
    }
  }
  if (latestFy && earliestFy && latestFy.financialYear !== earliestFy.financialYear) {
    summaryParts.push(
      `Reported revenue grew from ${formatInrCompact(earliestFy.revenueInr)} in FY ${earliestFy.financialYear} to ${formatInrCompact(latestFy.revenueInr)} in FY ${latestFy.financialYear}, with ${formatInrCompact(latestFy.profitInr)} net profit (${formatPercent(latestFy.profitMarginPct)} margin).`,
    );
  }
  if (highSeverityIssues > 0 || financialResult.missingYears.length > 0) {
    const flags: string[] = [];
    if (financialResult.missingYears.length > 0) {
      flags.push(`missing FY ${financialResult.missingYears.join(', ')} accounts`);
    }
    if (loans.some((l) => l.hasChronologyAnomaly)) {
      flags.push('a loan repayment predating registration');
    }
    if (financialResult.unusualMovements.length > 0) {
      flags.push(`an unusual FY ${financialResult.unusualMovements[0].financialYear} revenue swing`);
    }
    if (flags.length > 0) {
      summaryParts.push(`Reviewers should note ${flags.join(', ')}.`);
    }
  }

  const atAGlanceBullets: string[] = [];
  if (latestFy && earliestFy) {
    const lossCount = reportedSeries.filter((p) => p.isLoss).length;
    atAGlanceBullets.push(
      `Revenue scaled from ${formatInrCompact(earliestFy.revenueInr)} (FY ${earliestFy.financialYear}) to ${formatInrCompact(latestFy.revenueInr)} (FY ${latestFy.financialYear}); ${lossCount > 0 ? `${lossCount} loss-making year${lossCount === 1 ? '' : 's'} recorded earlier` : 'profitable across all reported years'}.`,
    );
  }
  if (equityEvents.length > 0 || loans.length > 0) {
    const eqText = totalEquityRecordedInr !== null ? `${formatInrCompact(totalEquityRecordedInr)} equity recorded` : 'no equity figures';
    const loanText = totalLoansRegisteredInr !== null ? `${formatInrCompact(totalLoansRegisteredInr)} bank loan registered` : 'no registered loans';
    atAGlanceBullets.push(`Capital activity shows ${eqText} and ${loanText}${loans.some((l) => l.hasChronologyAnomaly) ? ' (with a repayment date conflict)' : ''}.`);
  }
  if (directors.length > 0 || shareholders.length > 0) {
    const leftCount = directors.filter((d) => d.recordStatus === 'departure_recorded').length;
    const latestSh = shareholders.length > 0 ? shareholders[shareholders.length - 1] : null;
    atAGlanceBullets.push(
      `${directors.length} director${directors.length === 1 ? '' : 's'} appear across filings${leftCount > 0 ? ` (${leftCount} departure recorded)` : ''}${latestSh ? `; shareholder count rose to ${latestSh.shareholders} as of FY ${latestSh.financialYear}` : ''}.`,
    );
  }

  const profile: CompanyProfile = {
    companyName: parsed.companyName,
    cin: parsed.cin,
    status: parsed.status,
    sourceNote: parsed.sourceNote,
    companyType,
    incorporationDateIso: incFiling?.filedIso ?? null,
    incorporationFilingId: incFiling?.id ?? null,
    initialCapitalInr: incFiling?.capitalInr ?? null,
    summaryParagraph: summaryParts.join(' '),
    atAGlanceBullets,
  };

  const metrics: ExecutiveMetrics = {
    latestFy,
    previousFy,
    latestRevenueInr: latestFy?.revenueInr ?? null,
    latestProfitInr: latestFy?.profitInr ?? null,
    latestMarginPct: latestFy?.profitMarginPct ?? null,
    yoyRevenueChangePct: latestFy?.yoyRevenueChangePct ?? null,
    yoyRevenueIsGapComparison: yoyGap,
    rawFilingCount: parsed.records.length + parsed.malformed.length,
    uniqueFilingCount: uniqueFilings.length,
    duplicateCount,
    financialYearsWithAccounts: reportedSeries.length,
    missingFinancialYears: financialResult.missingYears,
    firstFilingDateIso,
    latestFilingDateIso,
    incorporationDateIso: incFiling?.filedIso ?? null,
    companyType,
    totalIssues: issues.length,
    highSeverityIssues,
    unresolvedIssues,
    dataQualityScoreNote:
      highSeverityIssues > 0
        ? `${highSeverityIssues} high-priority anomal${highSeverityIssues === 1 ? 'y' : 'ies'} require verification`
        : issues.length > 0
          ? 'Minor formatting/audit notes detected'
          : 'No data-quality anomalies detected',
  };

  return {
    isValid: true,
    parseError: null,
    profile,
    metrics,
    rawFilingCount: parsed.records.length + parsed.malformed.length,
    uniqueFilings,
    allNormalizedFilings: allNormalized,
    duplicateGroups,
    malformedRecords: parsed.malformed,
    financialSeries: financialResult.series,
    accountFilingsAll: uniqueFilings.filter((f) => f.form.toLowerCase() === 'accounts'),
    timeline,
    directors,
    directorEvents,
    shareholders,
    equityEvents,
    loans,
    totalEquityRecordedInr,
    totalLoansRegisteredInr,
    issues,
    wasSourceUnsorted,
  };
}
