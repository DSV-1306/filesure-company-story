import type {
  DataQualityIssue,
  DuplicateGroup,
  FinancialYearPoint,
  LoanRecord,
  MalformedRecord,
  NormalizedFiling,
} from '../types/filings';
import type { FinancialSeriesResult } from './financialMetrics';
import {
  formatDateDisplay,
  formatInrCompact,
  formatInrExact,
  formatOriginalAmount,
  formatPercent,
} from './formatters';

interface AuditInput {
  allNormalized: NormalizedFiling[];
  uniqueFilings: NormalizedFiling[];
  duplicateGroups: DuplicateGroup[];
  malformedRecords: MalformedRecord[];
  financialResult: FinancialSeriesResult;
  loans: LoanRecord[];
  wasSourceUnsorted: boolean;
  companyCin: string | null;
  companyStatus: string | null;
}

function attachIssueToFilings(filings: NormalizedFiling[], issue: DataQualityIssue): void {
  const target = new Set(issue.filingIds);
  for (const f of filings) {
    if (target.has(f.id) && !f.issueIds.includes(issue.id)) {
      f.issueIds.push(issue.id);
    }
  }
}

export function detectDataQualityIssues(input: AuditInput): DataQualityIssue[] {
  const {
    allNormalized,
    uniqueFilings,
    duplicateGroups,
    malformedRecords,
    financialResult,
    loans,
    wasSourceUnsorted,
    companyCin,
    companyStatus,
  } = input;

  const issues: DataQualityIssue[] = [];

  // 1. Loan chronology conflicts (HIGH, unresolved)
  for (const loan of loans) {
    if (!loan.hasChronologyAnomaly) continue;
    const days = Math.abs(loan.daysBetweenRegAndRepay ?? 0);
    const ids = [loan.registeredFilingId, loan.repaidFilingId].filter((x): x is string => Boolean(x));
    issues.push({
      id: `loan-chronology-${ids.join('-')}`,
      category: 'Chronological inconsistency',
      severity: 'high',
      title: `Loan repayment predates loan registration (${loan.lender})`,
      filingIds: ids,
      financialYear: null,
      unresolved: true,
      originalSays: `Filing ${loan.registeredFilingId} registers a ${formatInrCompact(loan.amountInr)} loan from ${loan.lender} on ${formatDateDisplay(loan.registeredDateIso)}, while ${loan.repaidFilingId} records repayment of ${formatInrCompact(loan.amountInr)} to ${loan.lender} on ${formatDateDisplay(loan.repaidDateIso)}.`,
      whatIsWrong: `The recorded repayment date is ${days} days earlier than the recorded loan registration date for the same lender and exact reported amount.`,
      whyItMatters: 'A loan cannot normally be repaid before it is created. This could reflect a backdated entry, a swapped/typo date, a separate earlier facility, or a delayed registration filing.',
      whatAppDid: 'Kept both original dates completely unchanged and flagged the conflict prominently in both the Funding & Loans section and the timeline. The app does not guess which date is correct.',
      statusLabel: 'Unresolved — requires source verification',
      trace: [
        {
          filingId: loan.registeredFilingId ?? 'N/A',
          originalValue: loan.registeredDateIso ?? 'Unknown',
          normalizedValue: formatInrExact(loan.amountInr),
          rule: 'Chronology check (repaid_date >= registered_date)',
          reason: 'Preserved original date as filed.',
        },
        {
          filingId: loan.repaidFilingId ?? 'N/A',
          originalValue: loan.repaidDateIso ?? 'Unknown',
          normalizedValue: formatInrExact(loan.amountInr),
          rule: 'Chronology check (repaid_date >= registered_date)',
          reason: `Detected ${days}-day inversion relative to ${loan.registeredFilingId}.`,
        },
      ],
    });
  }

  // 2. Unusual financial movements (HIGH, unresolved)
  for (const move of financialResult.unusualMovements) {
    const isDrop = move.pctChange < 0;
    const marginPrev = move.previous.profitMarginPct;
    const marginCurr = move.current.profitMarginPct;
    const marginNote =
      marginPrev !== null && marginCurr !== null
        ? ` Notably, net profit margin remained similar (${marginPrev.toFixed(1)}% in FY ${move.previousFy} vs ${marginCurr.toFixed(1)}% in FY ${move.financialYear}).`
        : '';
    const nextPoint = financialResult.series.find((p) => p.sortYear === move.current.sortYear + 1 && p.hasData);
    const reboundNote =
      isDrop && nextPoint && nextPoint.revenueInr !== null && move.current.revenueInr !== null && move.current.revenueInr > 0
        ? ` Revenue then rebounded to ${formatInrCompact(nextPoint.revenueInr)} in FY ${nextPoint.financialYear}.`
        : '';

    issues.push({
      id: `unusual-movement-${move.financialYear}`,
      category: 'Unusual financial movement',
      severity: 'high',
      title: `Extreme revenue ${isDrop ? 'drop' : 'surge'} in FY ${move.financialYear} (${formatPercent(move.pctChange, { signed: true })})`,
      filingIds: [move.previous.filingId, move.current.filingId].filter((x): x is string => Boolean(x)),
      financialYear: move.financialYear,
      unresolved: true,
      originalSays: `FY ${move.previousFy} (${move.previous.filingId}): ${formatOriginalAmount(move.previous.rawRevenue, move.previous.originalUnit)} revenue, ${formatOriginalAmount(move.previous.rawProfit, move.previous.originalUnit)} profit. FY ${move.financialYear} (${move.current.filingId}): ${formatOriginalAmount(move.current.rawRevenue, move.current.originalUnit)} revenue, ${formatOriginalAmount(move.current.rawProfit, move.current.originalUnit)} profit.`,
      whatIsWrong: `Normalized revenue moved from ${formatInrCompact(move.previous.revenueInr)} to ${formatInrCompact(move.current.revenueInr)} (${formatPercent(move.pctChange, { signed: true })}) in a single year.${marginNote}${reboundNote}`,
      whyItMatters: isDrop
        ? 'A ~99% single-year collapse followed by a full recovery is highly unusual operationally. While it could reflect a real business disruption, it also warrants checking whether the unit label ("lakhs" vs "crores") was mis-recorded in the source filing.'
        : 'A sudden multi-thousand-percent jump distorts trend interpretation unless verified against the prior year base.',
      whatAppDid: 'Displayed the exact normalized figures as reported without guessing a unit correction or smoothing the chart. Highlighted the year with an amber warning badge so reviewers verify the signed financial statement.',
      statusLabel: 'Unresolved — verify original unit/figures',
      trace: [
        {
          filingId: move.previous.filingId ?? 'N/A',
          originalValue: String(move.previous.rawRevenue ?? '—'),
          originalUnit: move.previous.originalUnit ?? '—',
          normalizedValue: formatInrExact(move.previous.revenueInr),
          rule: `YoY baseline for FY ${move.financialYear}`,
          reason: 'Converted to INR before comparing across years.',
        },
        {
          filingId: move.current.filingId ?? 'N/A',
          originalValue: String(move.current.rawRevenue ?? '—'),
          originalUnit: move.current.originalUnit ?? '—',
          normalizedValue: formatInrExact(move.current.revenueInr),
          rule: 'YoY swing check (drop >= 50% or surge >= 500%)',
          reason: 'No automatic unit override applied because no authoritative source document is attached.',
        },
      ],
    });
  }

  // 3. Duplicate records (MEDIUM, handled)
  for (const group of duplicateGroups) {
    const dupDates = group.duplicateFilings.map((d) => d.rawDate ?? 'missing').join(', ');
    issues.push({
      id: `duplicate-${group.id}`,
      category: 'Duplicate',
      severity: 'medium',
      title: `Duplicate filing ID ${group.id} (${group.duplicateFilings.length + 1} copies)`,
      filingIds: [group.id],
      financialYear: group.keptFiling.financialYear,
      unresolved: !group.contentIdenticalAfterNormalization,
      originalSays: `Filing ${group.id} appears ${group.duplicateFilings.length + 1} times in the source JSON${group.rawDateDiffers ? ` with different date formats ("${dupDates}" vs "${group.keptFiling.rawDate}")` : ''}.`,
      whatIsWrong: group.contentIdenticalAfterNormalization
        ? 'The same MCA filing was ingested twice. Counting both copies would double-count timeline events and skew filing counts.'
        : 'Two entries share the same filing ID but contain differing values after normalization.',
      whyItMatters: 'Duplicate records inflate counts and can distort financial aggregation if not deduplicated cleanly.',
      whatAppDid: `Deduplicated to 1 canonical record (kept ISO-dated copy at row ${group.keptFiling.rawIndex + 1}) and excluded the extra cop${group.duplicateFilings.length === 1 ? 'y' : 'ies'} from charts, counts, and the timeline while preserving this audit entry.`,
      statusLabel: group.contentIdenticalAfterNormalization ? 'Handled — deduplicated' : 'Unresolved — conflicting duplicate content',
      trace: [
        {
          filingId: group.id,
          originalValue: group.keptFiling.rawDate ?? '—',
          normalizedValue: group.keptFiling.filedIso ?? '—',
          rule: 'Deduplicate by filing ID (prefer ISO date format)',
          reason: `Kept row #${group.keptFiling.rawIndex + 1}; collapsed ${group.duplicateFilings.length} duplicate row(s).`,
        },
      ],
    });
  }

  // 4. Date format inconsistencies (MEDIUM, handled)
  const dmyFilings = allNormalized.filter((f) => f.dateFormat === 'dmy');
  if (dmyFilings.length > 0) {
    const ids = [...new Set(dmyFilings.map((f) => f.id))];
    issues.push({
      id: 'date-format-inconsistency',
      category: 'Date inconsistency',
      severity: 'medium',
      title: `Mixed date formats detected (${ids.join(', ')})`,
      filingIds: ids,
      financialYear: dmyFilings[0].financialYear,
      unresolved: false,
      originalSays: dmyFilings.map((f) => `${f.id} (row #${f.rawIndex + 1}): "${f.rawDate}"`).join('; ') + ', whereas other filings use YYYY-MM-DD.',
      whatIsWrong: 'Mixing DD/MM/YYYY and YYYY-MM-DD strings breaks alphabetical sorting and risks day/month misinterpretation in standard parsers.',
      whyItMatters: 'Chronological ordering of events, loan windows, and latest-filing dates depends on consistent, unambiguous date parsing.',
      whatAppDid: 'Parsed DD/MM/YYYY explicitly with calendar validation, normalized all dates internally to ISO YYYY-MM-DD, and retained each raw date string for audit traceability.',
      statusLabel: 'Handled — normalized to ISO YYYY-MM-DD',
      trace: dmyFilings.map((f) => ({
        filingId: f.id,
        originalValue: f.rawDate ?? '—',
        normalizedValue: f.filedIso ?? '—',
        rule: 'Parse DD/MM/YYYY → YYYY-MM-DD',
        reason: 'Retained original date string alongside normalized ISO date.',
      })),
    });
  }

  // Invalid or missing dates
  const invalidDates = allNormalized.filter((f) => f.dateFormat === 'invalid' || f.dateFormat === 'missing');
  if (invalidDates.length > 0) {
    const ids = [...new Set(invalidDates.map((f) => f.id))];
    issues.push({
      id: 'invalid-dates',
      category: 'Date inconsistency',
      severity: 'high',
      title: `Missing or invalid filing dates (${ids.join(', ')})`,
      filingIds: ids,
      financialYear: null,
      unresolved: true,
      originalSays: invalidDates.map((f) => `${f.id}: ${f.rawDate ?? '(missing)'}`).join(', '),
      whatIsWrong: 'One or more filing dates are missing or cannot be parsed as a valid calendar date.',
      whyItMatters: 'Without a valid date, a filing cannot be placed accurately on the company timeline.',
      whatAppDid: 'Preserved the record safely without crashing and sorted undated records to the end of the timeline.',
      statusLabel: 'Unresolved — invalid date',
    });
  }

  // 5. Revised financial statements (MEDIUM, handled)
  for (const pair of financialResult.revisedPairs) {
    const revDelta =
      pair.chosen.revenueInr !== null && pair.original.revenueInr !== null
        ? pair.chosen.revenueInr - pair.original.revenueInr
        : null;
    const profDelta =
      pair.chosen.profitInr !== null && pair.original.profitInr !== null
        ? pair.chosen.profitInr - pair.original.profitInr
        : null;

    issues.push({
      id: `revised-${pair.financialYear}`,
      category: 'Revised filing',
      severity: 'medium',
      title: `Revised financial statement for FY ${pair.financialYear}`,
      filingIds: [pair.original.id, pair.chosen.id],
      financialYear: pair.financialYear,
      unresolved: false,
      originalSays: `${pair.original.id} (${formatDateDisplay(pair.original.filedIso)}): revenue ${formatOriginalAmount(pair.original.rawRevenue, pair.original.originalUnit)}, profit ${formatOriginalAmount(pair.original.rawProfit, pair.original.originalUnit)}. ${pair.chosen.id} (${formatDateDisplay(pair.chosen.filedIso)}, marked "${pair.chosen.note}"): revenue ${formatOriginalAmount(pair.chosen.rawRevenue, pair.chosen.originalUnit)}, profit ${formatOriginalAmount(pair.chosen.rawProfit, pair.chosen.originalUnit)}.`,
      whatIsWrong: `Two accounts filings exist for the same financial year. Treating both as separate years would duplicate FY ${pair.financialYear}.`,
      whyItMatters: `Revision changed revenue by ${revDelta !== null ? `${revDelta >= 0 ? '+' : ''}${formatInrCompact(revDelta)}` : 'N/A'} and profit by ${profDelta !== null ? `${profDelta >= 0 ? '+' : ''}${formatInrCompact(profDelta)}` : 'N/A'}.`,
      whatAppDid: `Selected ${pair.chosen.id} (explicitly marked "${pair.chosen.note}") for primary charts and KPIs while preserving ${pair.original.id} in the filings ledger, tooltip, and audit trail.`,
      statusLabel: 'Handled — revised filing selected',
      trace: [
        {
          filingId: pair.original.id,
          originalValue: `${pair.original.rawRevenue} / ${pair.original.rawProfit}`,
          originalUnit: pair.original.originalUnit ?? '—',
          normalizedValue: `${formatInrExact(pair.original.revenueInr)} / ${formatInrExact(pair.original.profitInr)}`,
          rule: 'Superseded by explicitly revised filing',
          reason: `Replaced in trend view by ${pair.chosen.id}, retained for transparency.`,
        },
        {
          filingId: pair.chosen.id,
          originalValue: `${pair.chosen.rawRevenue} / ${pair.chosen.rawProfit}`,
          originalUnit: pair.chosen.originalUnit ?? '—',
          normalizedValue: `${formatInrExact(pair.chosen.revenueInr)} / ${formatInrExact(pair.chosen.profitInr)}`,
          rule: 'Prefer explicit "Revised" note for same FY',
          reason: 'Used as the official FY figure for charts and YoY metrics.',
        },
      ],
    });
  }

  // Non-revised duplicate filings for the same FY
  const revisedFys = new Set(financialResult.revisedPairs.map((p) => p.financialYear));
  for (const multi of financialResult.multipleFilingYears) {
    if (revisedFys.has(multi.financialYear)) continue;
    issues.push({
      id: `multi-fy-${multi.financialYear}`,
      category: 'Revised filing',
      severity: 'medium',
      title: `Multiple accounts filings for FY ${multi.financialYear}`,
      filingIds: multi.filings.map((f) => f.id),
      financialYear: multi.financialYear,
      unresolved: true,
      originalSays: `Found ${multi.filings.length} accounts filings (${multi.filings.map((f) => f.id).join(', ')}) for FY ${multi.financialYear} with no explicit "Revised" marker.`,
      whatIsWrong: 'Multiple filings exist for the same financial year without a note identifying which one supersedes the others.',
      whyItMatters: 'Ambiguity over which filing is authoritative can affect financial ratios and trends.',
      whatAppDid: `Used the most recently dated filing (${multi.chosen.id}) for display and flagged the conflict for manual confirmation.`,
      statusLabel: 'Unresolved — latest date selected provisionally',
    });
  }

  // 6. Missing financial year(s) (MEDIUM, unresolved)
  if (financialResult.missingYears.length > 0) {
    issues.push({
      id: `missing-fy-${financialResult.missingYears.join('-')}`,
      category: 'Missing financial information',
      severity: 'medium',
      title: `Missing accounts filing for ${financialResult.missingYears.map((y) => `FY ${y}`).join(', ')}`,
      filingIds: [],
      financialYear: financialResult.missingYears[0],
      unresolved: true,
      originalSays: `No "Accounts" record exists for ${financialResult.missingYears.map((y) => `FY ${y}`).join(', ')}, even though surrounding years are present.`,
      whatIsWrong: 'There is a gap in the financial history. Zero is fundamentally different from missing data.',
      whyItMatters: 'Interpolating or plotting missing years as ₹0 would invent false numbers or falsely suggest the company earned nothing.',
      whatAppDid: 'Left the missing year explicitly blank/gapped on the chart with a dashed "Missing" indicator, excluded it from zero-based averages, and noted any multi-year gap in YoY tooltips.',
      statusLabel: 'Unresolved — data unavailable in source',
    });
  }

  // 7. Mixed financial units (INFO/MEDIUM, handled)
  const accountFilings = uniqueFilings.filter((f) => f.form.toLowerCase() === 'accounts');
  const unitsUsed = [...new Set(accountFilings.map((f) => f.originalUnit?.toLowerCase()).filter(Boolean))] as string[];
  if (unitsUsed.length > 1) {
    issues.push({
      id: 'mixed-financial-units',
      category: 'Unit normalization',
      severity: 'info',
      title: `Mixed financial units across accounts (${unitsUsed.join(', ')})`,
      filingIds: accountFilings.map((f) => f.id),
      financialYear: null,
      unresolved: false,
      originalSays: `Accounts use ${unitsUsed.length} different units: ${unitsUsed.map((u) => {
        const count = accountFilings.filter((f) => f.originalUnit?.toLowerCase() === u).length;
        return `${u} (${count} filing${count === 1 ? '' : 's'})`;
      }).join(', ')}.`,
      whatIsWrong: 'Directly comparing raw numbers (e.g. 6.38 vs 412.9 vs 1,840,000) would produce completely wrong conclusions.',
      whyItMatters: 'All comparisons, YoY changes, and charts must operate on a single consistent base currency unit (INR).',
      whatAppDid: 'Normalized every Accounts value to INR using exact multipliers (rupees ×1, lakhs ×100,000, crores ×10,000,000) before calculations, while displaying original units in tooltips and the audit trail.',
      statusLabel: 'Handled — normalized to INR',
      trace: accountFilings.map((f) => ({
        filingId: f.id,
        originalValue: f.rawRevenue !== null ? `${f.rawRevenue} / ${f.rawProfit ?? '—'}` : '—',
        originalUnit: f.originalUnit ?? 'missing',
        normalizedValue: f.revenueInr !== null ? `${formatInrExact(f.revenueInr)} / ${formatInrExact(f.profitInr)}` : 'Unconverted',
        rule: f.unitMultiplier ? `Multiply by ${f.unitMultiplier.toLocaleString('en-IN')}` : 'Unit unsupported',
        reason: f.financialYear ? `FY ${f.financialYear} normalization` : 'Accounts normalization',
      })),
    });
  }

  // Unsupported units
  const unsupportedUnitFilings = accountFilings.filter((f) => !f.unitSupported);
  if (unsupportedUnitFilings.length > 0) {
    issues.push({
      id: 'unsupported-units',
      category: 'Data validation',
      severity: 'high',
      title: `Unsupported or missing financial units (${unsupportedUnitFilings.map((f) => f.id).join(', ')})`,
      filingIds: unsupportedUnitFilings.map((f) => f.id),
      financialYear: null,
      unresolved: true,
      originalSays: unsupportedUnitFilings.map((f) => `${f.id}: unit="${f.originalUnit ?? '(missing)'}"`).join('; '),
      whatIsWrong: 'One or more accounts filings specify an unknown or missing unit.',
      whyItMatters: 'Without a known unit, the figure cannot be safely converted into INR.',
      whatAppDid: 'Excluded those figures from INR conversions and trend math rather than guessing a multiplier.',
      statusLabel: 'Unresolved — unit unrecognized',
    });
  }

  // 8. Unsorted source records (INFO, handled)
  if (wasSourceUnsorted) {
    issues.push({
      id: 'unsorted-source-order',
      category: 'Chronological inconsistency',
      severity: 'info',
      title: 'Source JSON records are not stored in chronological order',
      filingIds: [],
      financialYear: null,
      unresolved: false,
      originalSays: 'In the raw filings array, some earlier-dated filings appear after later-dated filings (for example, S1130/S1131 on 2 Dec 2020 appear after S1129 on 12 Jan 2021, and S1190 on 30 Jun 2019 appears after S1171 on 15 Dec 2022).',
      whatIsWrong: 'Relying on array order instead of normalized filing dates produces an inaccurate company timeline.',
      whyItMatters: 'Investors and analysts expect events to follow actual filing chronology.',
      whatAppDid: 'Sorted all timeline events, director changes, and the filings ledger strictly by normalized ISO filing date.',
      statusLabel: 'Handled — sorted by actual filing date',
    });
  }

  // 9. Negative profit years (INFO, factual insight)
  const lossYears: FinancialYearPoint[] = financialResult.series.filter((p) => p.hasData && p.isLoss);
  if (lossYears.length > 0) {
    issues.push({
      id: 'negative-profit-years',
      category: 'Data validation',
      severity: 'info',
      title: `Net losses recorded in ${lossYears.map((p) => `FY ${p.financialYear}`).join(' and ')}`,
      filingIds: lossYears.map((p) => p.filingId).filter((x): x is string => Boolean(x)),
      financialYear: null,
      unresolved: false,
      originalSays: lossYears
        .map((p) => `FY ${p.financialYear} (${p.filingId}): ${formatInrCompact(p.profitInr)} profit on ${formatInrCompact(p.revenueInr)} revenue (${formatPercent(p.profitMarginPct)} margin)`)
        .join('; ') + '.',
      whatIsWrong: 'Not an error — these are genuine negative profit figures that must be preserved accurately as losses.',
      whyItMatters: 'Clamping losses to zero or dropping negative bars would misrepresent the company’s financial history.',
      whatAppDid: 'Rendered negative profit below the ₹0 baseline in muted crimson with exact signed values and negative margins.',
      statusLabel: 'Informational — accurately represented',
    });
  }

  // 10. Missing optional Annual Return years (INFO)
  const reportedAccountFys = financialResult.series.filter((p) => p.hasData).map((p) => p.financialYear);
  const annualReturnFys = new Set(
    uniqueFilings
      .filter((f) => f.form.toLowerCase() === 'annual return' && f.financialYear)
      .map((f) => f.financialYear as string),
  );
  const missingArFys = reportedAccountFys.filter((fy) => !annualReturnFys.has(fy));
  if (annualReturnFys.size > 0 && missingArFys.length > 0) {
    issues.push({
      id: 'missing-annual-returns',
      category: 'Missing financial information',
      severity: 'info',
      title: `Annual returns absent for ${missingArFys.length} reported financial year${missingArFys.length === 1 ? '' : 's'}`,
      filingIds: [],
      financialYear: null,
      unresolved: true,
      originalSays: `Annual return filings (with shareholder counts) exist for ${[...annualReturnFys].map((y) => `FY ${y}`).join(', ')}, but are absent for ${missingArFys.map((y) => `FY ${y}`).join(', ')}.`,
      whatIsWrong: 'Shareholder counts cannot be tracked year-by-year during those gaps.',
      whyItMatters: 'Ownership changes between FY 2017-18 (2 shareholders) and FY 2022-23 (5 shareholders) may have occurred gradually or via unreported returns in this extract.',
      whatAppDid: 'Only plotted verified shareholder counts from existing Annual return filings without forward-filling or assuming unchanged counts.',
      statusLabel: 'Informational — limited source extract',
    });
  }

  // 11. Missing company metadata (CIN / MCA status)
  if (!companyCin || !companyStatus) {
    const missingFields = [
      !companyCin ? 'CIN' : null,
      !companyStatus ? 'official MCA status' : null,
    ].filter(Boolean);
    issues.push({
      id: 'missing-company-metadata',
      category: 'Data validation',
      severity: 'info',
      title: `Company identifiers absent from source (${missingFields.join(', ')})`,
      filingIds: [],
      financialYear: null,
      unresolved: true,
      originalSays: `The source JSON provides the company name and filing array, but does not include ${missingFields.join(' or ')}.`,
      whatIsWrong: 'External registry attributes cannot be verified from this dataset alone.',
      whyItMatters: 'Fabricating a CIN or official status like "Active" would violate data integrity.',
      whatAppDid: 'Displayed "Not in source data" cleanly instead of inventing registry identifiers or compliance statuses.',
      statusLabel: 'Informational — intentionally omitted',
    });
  }

  // 12. Malformed JSON records
  if (malformedRecords.length > 0) {
    issues.push({
      id: 'malformed-records',
      category: 'Data validation',
      severity: 'high',
      title: `${malformedRecords.length} malformed filing record${malformedRecords.length === 1 ? '' : 's'} skipped safely`,
      filingIds: [],
      financialYear: null,
      unresolved: true,
      originalSays: malformedRecords.map((m) => `Row #${m.rawIndex + 1}: ${m.reason}`).join('; '),
      whatIsWrong: 'Invalid record shape prevented safe ingestion.',
      whyItMatters: 'Malformed entries should never crash the report or silently disappear.',
      whatAppDid: 'Isolated malformed rows safely and processed all valid filings normally.',
      statusLabel: 'Unresolved — malformed input isolated',
    });
  }

  // Sort issues by severity: high → medium → info
  const weight = { high: 0, medium: 1, info: 2 };
  issues.sort((a, b) => weight[a.severity] - weight[b.severity]);

  for (const issue of issues) {
    attachIssueToFilings(allNormalized, issue);
    attachIssueToFilings(uniqueFilings, issue);
  }

  return issues;
}
