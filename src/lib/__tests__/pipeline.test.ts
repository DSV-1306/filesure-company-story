import { describe, expect, it } from 'vitest';
import rawFilings from '../../data/filings.json';
import { processCompanyDataset } from '../processDataset';
import { normalizeDate } from '../normalizeFilings';
import { safeParseJsonInput } from '../parseFilings';
import { formatInrCompact, formatPercent } from '../formatters';

describe('FileSure data-processing pipeline — Tarangini Packaging dataset', () => {
  const result = processCompanyDataset(rawFilings);

  it('loads and validates the source dataset cleanly', () => {
    expect(result.isValid).toBe(true);
    expect(result.parseError).toBeNull();
    expect(result.profile.companyName).toBe('Tarangini Packaging Private Limited');
    expect(result.profile.cin).toBeNull();
    expect(result.profile.status).toBeNull();
    expect(result.profile.companyType).toBe('Private Limited Company');
    expect(result.rawFilingCount).toBe(19);
  });

  it('A. detects and deduplicates filing S1081 without losing audit transparency', () => {
    expect(result.uniqueFilings).toHaveLength(18);
    expect(result.metrics.duplicateCount).toBe(1);
    expect(result.duplicateGroups).toHaveLength(1);
    expect(result.duplicateGroups[0].id).toBe('S1081');
    expect(result.duplicateGroups[0].contentIdenticalAfterNormalization).toBe(true);
    expect(result.duplicateGroups[0].rawDateDiffers).toBe(true);
    // Kept canonical copy should use ISO date
    expect(result.duplicateGroups[0].keptFiling.dateFormat).toBe('iso');
    expect(result.duplicateGroups[0].keptFiling.filedIso).toBe('2019-10-29');

    const s1081InUnique = result.uniqueFilings.filter((f) => f.id === 'S1081');
    expect(s1081InUnique).toHaveLength(1);

    const dupIssue = result.issues.find((i) => i.category === 'Duplicate');
    expect(dupIssue).toBeDefined();
    expect(dupIssue?.filingIds).toContain('S1081');
  });

  it('B. normalizes DD/MM/YYYY and YYYY-MM-DD dates and sorts chronologically', () => {
    expect(normalizeDate('29/10/2019')).toEqual({
      raw: '29/10/2019',
      iso: '2019-10-29',
      timestamp: Date.UTC(2019, 9, 29),
      format: 'dmy',
    });
    expect(normalizeDate('2019-10-29').iso).toBe('2019-10-29');
    expect(normalizeDate('31/02/2020').format).toBe('invalid');
    expect(normalizeDate('not-a-date').iso).toBeNull();
    expect(normalizeDate(null).format).toBe('missing');

    expect(result.wasSourceUnsorted).toBe(true);
    const dateIssue = result.issues.find((i) => i.id === 'date-format-inconsistency');
    expect(dateIssue).toBeDefined();
    expect(dateIssue?.filingIds).toContain('S1081');

    // Timeline must be strictly non-decreasing by ISO date
    for (let i = 1; i < result.timeline.length; i++) {
      const prev = result.timeline[i - 1].dateIso;
      const curr = result.timeline[i].dateIso;
      if (prev && curr) {
        expect(curr >= prev).toBe(true);
      }
    }
    expect(result.metrics.firstFilingDateIso).toBe('2016-07-11');
    expect(result.metrics.latestFilingDateIso).toBe('2025-10-30');
  });

  it('C. normalizes mixed financial units (rupees, lakhs, crores) accurately to INR', () => {
    const byFy = new Map(result.financialSeries.map((p) => [p.financialYear, p]));

    expect(byFy.get('2016-17')?.revenueInr).toBe(1_840_000);
    expect(byFy.get('2016-17')?.profitInr).toBe(-310_000);
    expect(byFy.get('2016-17')?.originalUnit).toBe('rupees');

    expect(byFy.get('2017-18')?.revenueInr).toBe(9_640_000);
    expect(byFy.get('2017-18')?.profitInr).toBe(410_000);

    expect(byFy.get('2018-19')?.revenueInr).toBe(21_470_000);
    expect(byFy.get('2018-19')?.profitInr).toBe(1_820_000);

    expect(byFy.get('2019-20')?.revenueInr).toBe(19_830_000);
    expect(byFy.get('2019-20')?.profitInr).toBe(-2_260_000);

    expect(byFy.get('2022-23')?.revenueInr).toBe(63_800_000);
    expect(byFy.get('2022-23')?.profitInr).toBe(5_400_000);
    expect(byFy.get('2022-23')?.originalUnit).toBe('crores');

    expect(byFy.get('2023-24')?.revenueInr).toBe(891_000);
    expect(byFy.get('2023-24')?.profitInr).toBe(77_000);

    expect(byFy.get('2024-25')?.revenueInr).toBe(112_460_000);
    expect(byFy.get('2024-25')?.profitInr).toBe(10_230_000);

    const unitIssue = result.issues.find((i) => i.id === 'mixed-financial-units');
    expect(unitIssue).toBeDefined();
  });

  it('D. selects revised filing S1171 over S1166 for FY 2021-22 while preserving S1166', () => {
    const fy2122 = result.financialSeries.find((p) => p.financialYear === '2021-22');
    expect(fy2122).toBeDefined();
    expect(fy2122?.filingId).toBe('S1171');
    expect(fy2122?.isRevised).toBe(true);
    expect(fy2122?.revenueInr).toBe(41_290_000);
    expect(fy2122?.profitInr).toBe(2_980_000);
    expect(fy2122?.supersededFiling?.id).toBe('S1166');
    expect(fy2122?.supersededFiling?.revenueInr).toBe(40_290_000);
    expect(fy2122?.supersededFiling?.profitInr).toBe(3_150_000);

    const s1166 = result.uniqueFilings.find((f) => f.id === 'S1166');
    expect(s1166?.supersededById).toBe('S1171');
    expect(result.metrics.financialYearsWithAccounts).toBe(8);
  });

  it('E. keeps missing financial year FY 2020-21 as null (unavailable, never zero)', () => {
    expect(result.financialSeries).toHaveLength(9);
    const fy2021 = result.financialSeries.find((p) => p.financialYear === '2020-21');
    expect(fy2021).toBeDefined();
    expect(fy2021?.hasData).toBe(false);
    expect(fy2021?.revenueInr).toBeNull();
    expect(fy2021?.profitInr).toBeNull();
    expect(fy2021?.profitMarginPct).toBeNull();
    expect(result.metrics.missingFinancialYears).toEqual(['2020-21']);
  });

  it('F. detects loan chronology anomaly (repaid 2019-06-30 before registered 2020-01-20)', () => {
    expect(result.loans).toHaveLength(1);
    const loan = result.loans[0];
    expect(loan.lender).toBe('Sample Bank');
    expect(loan.amountInr).toBe(12_000_000);
    expect(loan.registeredFilingId).toBe('S1102');
    expect(loan.registeredDateIso).toBe('2020-01-20');
    expect(loan.repaidFilingId).toBe('S1190');
    expect(loan.repaidDateIso).toBe('2019-06-30');
    expect(loan.hasChronologyAnomaly).toBe(true);
    expect(loan.daysBetweenRegAndRepay).toBe(-204);

    const loanIssue = result.issues.find((i) => i.id.startsWith('loan-chronology-'));
    expect(loanIssue?.severity).toBe('high');
    expect(loanIssue?.unresolved).toBe(true);
  });

  it('G. detects unusual revenue drop in FY 2023-24 and rebound in FY 2024-25 without altering values', () => {
    const fy2324 = result.financialSeries.find((p) => p.financialYear === '2023-24');
    const fy2425 = result.financialSeries.find((p) => p.financialYear === '2024-25');

    expect(fy2324?.isUnusualMovement).toBe(true);
    expect(fy2324?.revenueInr).toBe(891_000);
    expect(fy2324?.yoyRevenueChangePct).toBeCloseTo(-98.6, 1);

    expect(fy2425?.isUnusualMovement).toBe(true);
    expect(fy2425?.revenueInr).toBe(112_460_000);
    expect(fy2425?.profitInr).toBe(10_230_000);
    expect(fy2425?.profitMarginPct).toBeCloseTo(9.1, 1);

    const anomalyIssue = result.issues.find((i) => i.id === 'unusual-movement-2023-24');
    expect(anomalyIssue?.severity).toBe('high');
    expect(anomalyIssue?.unresolved).toBe(true);
  });

  it('H. separates equity from debt and extracts leadership accurately', () => {
    expect(result.totalEquityRecordedInr).toBe(4_600_000);
    expect(result.totalLoansRegisteredInr).toBe(12_000_000);
    const allotment = result.equityEvents.find((e) => e.type === 'share_allotment');
    expect(allotment?.shares).toBe(15_000);
    expect(allotment?.impliedPricePerShare).toBe(300);

    expect(result.directors.map((d) => d.name)).toEqual(['Meera Joshi', 'Arvind Rao', 'Farah Khan']);
    expect(result.directors.find((d) => d.name === 'Arvind Rao')?.recordStatus).toBe('departure_recorded');
    expect(result.directors.find((d) => d.name === 'Meera Joshi')?.recordStatus).toBe('no_departure_recorded');
    expect(result.shareholders.map((s) => s.shareholders)).toEqual([2, 2, 5]);
  });

  it('formats Indian currency and percentages clearly', () => {
    expect(formatInrCompact(112_460_000)).toBe('₹11.25 Cr');
    expect(formatInrCompact(63_800_000)).toBe('₹6.38 Cr');
    expect(formatInrCompact(891_000)).toBe('₹8.91 L');
    expect(formatInrCompact(-310_000)).toBe('-₹3.10 L');
    expect(formatInrCompact(null)).toBe('Unavailable');
    expect(formatPercent(9.0965, { decimals: 1 })).toBe('9.1%');
    expect(formatPercent(-98.6, { signed: true, decimals: 1 })).toBe('-98.6%');
  });
});

describe('Empty, invalid, and malformed dataset resilience', () => {
  it('handles empty JSON string gracefully', () => {
    const parsed = safeParseJsonInput('   ');
    expect(parsed.ok).toBe(false);
    expect(parsed.error).toContain('empty');
  });

  it('handles invalid JSON syntax gracefully', () => {
    const parsed = safeParseJsonInput('{ bad json');
    expect(parsed.ok).toBe(false);
    expect(parsed.error).toContain('Invalid JSON');
  });

  it('handles missing filings array and empty filings array safely', () => {
    const invalid = processCompanyDataset({ company: 'Test Co' });
    expect(invalid.isValid).toBe(false);
    expect(invalid.parseError).toBeTruthy();

    const empty = processCompanyDataset({ company: 'Empty Corp', filings: [] });
    expect(empty.isValid).toBe(true);
    expect(empty.uniqueFilings).toHaveLength(0);
    expect(empty.financialSeries).toHaveLength(0);
    expect(empty.metrics.latestRevenueInr).toBeNull();
  });

  it('isolates malformed rows, unknown units, and invalid numeric values without crashing', () => {
    const messy = processCompanyDataset({
      company: 'Messy Test Ltd',
      filings: [
        null,
        { foo: 'bar' },
        { id: 'M1', form: 'Accounts', filed: '2024-10-01', financial_year: '2023-24', unit: 'millions', revenue: 5, profit: 1 },
        { id: 'M2', form: 'Accounts', filed: '2024-10-05', financial_year: '2024-25', unit: 'lakhs', revenue: 'N/A', profit: 12 },
        { id: 'M3', form: 'Accounts', filed: '32/13/2024', financial_year: '2022-23', unit: 'lakhs', revenue: 10, profit: -2 },
      ],
    });
    expect(messy.isValid).toBe(true);
    expect(messy.malformedRecords).toHaveLength(2);
    expect(messy.uniqueFilings).toHaveLength(3);
    expect(messy.issues.some((i) => i.id === 'malformed-records')).toBe(true);
    expect(messy.issues.some((i) => i.id === 'unsupported-units')).toBe(true);
    expect(messy.issues.some((i) => i.id === 'invalid-dates')).toBe(true);
  });
});
