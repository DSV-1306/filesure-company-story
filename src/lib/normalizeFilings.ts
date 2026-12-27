import type {
  DuplicateGroup,
  NormalizedDate,
  NormalizedFiling,
  RawFilingRecord,
} from '../types/filings';

export const UNIT_MULTIPLIERS: Record<string, number> = {
  rupee: 1,
  rupees: 1,
  inr: 1,
  lakh: 100_000,
  lakhs: 100_000,
  lac: 100_000,
  lacs: 100_000,
  crore: 10_000_000,
  crores: 10_000_000,
  cr: 10_000_000,
};

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1850 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Normalizes YYYY-MM-DD and DD/MM/YYYY filing dates into ISO YYYY-MM-DD.
 * Invalid dates return null ISO while preserving the raw string.
 */
export function normalizeDate(rawValue: unknown): NormalizedDate {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return { raw: null, iso: null, timestamp: null, format: 'missing' };
  }
  if (typeof rawValue !== 'string') {
    return { raw: String(rawValue), iso: null, timestamp: null, format: 'invalid' };
  }
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { raw: null, iso: null, timestamp: null, format: 'missing' };
  }

  // ISO: YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (isValidCalendarDate(year, month, day)) {
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return { raw: trimmed, iso, timestamp: Date.UTC(year, month - 1, day), format: 'iso' };
    }
    return { raw: trimmed, iso: null, timestamp: null, format: 'invalid' };
  }

  // Indian standard DD/MM/YYYY
  const dmyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (isValidCalendarDate(year, month, day)) {
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return { raw: trimmed, iso, timestamp: Date.UTC(year, month - 1, day), format: 'dmy' };
    }
    return { raw: trimmed, iso: null, timestamp: null, format: 'invalid' };
  }

  return { raw: trimmed, iso: null, timestamp: null, format: 'invalid' };
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const cleaned = value.replace(/,/g, '').trim();
    const num = Number(cleaned);
    if (Number.isFinite(num)) return num;
  }
  return null;
}

export function normalizeSingleRecord(rawIndex: number, record: RawFilingRecord): NormalizedFiling {
  const warnings: string[] = [];

  const id = typeof record.id === 'string' && record.id.trim() ? record.id.trim() : `MISSING_ID_${rawIndex + 1}`;
  if (id.startsWith('MISSING_ID_')) {
    warnings.push('Filing ID is missing in the source JSON.');
  }

  const form = typeof record.form === 'string' && record.form.trim() ? record.form.trim() : 'Unknown form';
  if (form === 'Unknown form') {
    warnings.push('Filing form type is missing in the source JSON.');
  }

  const dateInfo = normalizeDate(record.filed);
  if (dateInfo.format === 'dmy') {
    warnings.push(`Date recorded as DD/MM/YYYY (${dateInfo.raw}); normalized to ${dateInfo.iso}.`);
  } else if (dateInfo.format === 'invalid') {
    warnings.push(`Invalid filing date "${dateInfo.raw}" could not be normalized.`);
  } else if (dateInfo.format === 'missing') {
    warnings.push('Filing date is missing.');
  }

  const financialYear =
    typeof record.financial_year === 'string' && record.financial_year.trim()
      ? record.financial_year.trim()
      : null;

  const note = typeof record.note === 'string' && record.note.trim() ? record.note.trim() : null;
  const isRevised = Boolean(note && /revised|restated|amended/i.test(note));

  const originalUnit = typeof record.unit === 'string' && record.unit.trim() ? record.unit.trim() : null;
  const unitKey = originalUnit ? originalUnit.toLowerCase() : null;
  const unitMultiplier = unitKey && unitKey in UNIT_MULTIPLIERS ? UNIT_MULTIPLIERS[unitKey] : null;
  const isAccounts = form.toLowerCase() === 'accounts';
  const unitSupported = !isAccounts || unitMultiplier !== null;

  const rawRevenue = toFiniteNumber(record.revenue);
  const rawProfit = toFiniteNumber(record.profit);

  if (isAccounts) {
    if (record.revenue !== undefined && rawRevenue === null) {
      warnings.push('Revenue field is present but not a valid number.');
    }
    if (record.profit !== undefined && rawProfit === null) {
      warnings.push('Profit field is present but not a valid number.');
    }
    if (!originalUnit) {
      warnings.push('Accounts filing is missing a financial unit.');
    } else if (unitMultiplier === null) {
      warnings.push(`Unsupported financial unit "${originalUnit}"; figures were not converted to INR.`);
    }
  }

  // Round to nearest rupee only after exact decimal multiplication to avoid floating-point artifacts (e.g. 6.38 * 1e7 = 63799999.99999999)
  const revenueInr =
    rawRevenue !== null && unitMultiplier !== null
      ? Math.round(rawRevenue * unitMultiplier)
      : null;
  const profitInr =
    rawProfit !== null && unitMultiplier !== null
      ? Math.round(rawProfit * unitMultiplier)
      : null;

  const directors = Array.isArray(record.directors)
    ? record.directors.filter((d): d is string => typeof d === 'string' && d.trim().length > 0).map((d) => d.trim())
    : [];

  const capitalInr = toFiniteNumber(record.capital_inr);
  const shareholders = toFiniteNumber(record.shareholders);
  const shares = toFiniteNumber(record.shares);
  const raisedInr = toFiniteNumber(record.raised_inr);
  const lender = typeof record.lender === 'string' && record.lender.trim() ? record.lender.trim() : null;
  const amountInr = toFiniteNumber(record.amount_inr);
  const personName = typeof record.name === 'string' && record.name.trim() ? record.name.trim() : null;

  return {
    rawIndex,
    id,
    form,
    rawDate: dateInfo.raw,
    filedIso: dateInfo.iso,
    filedTimestamp: dateInfo.timestamp,
    dateFormat: dateInfo.format,
    financialYear,
    note,
    isRevised,
    supersededById: null,
    originalUnit,
    unitMultiplier,
    unitSupported,
    rawRevenue,
    rawProfit,
    revenueInr,
    profitInr,
    directors,
    capitalInr,
    shareholders,
    shares,
    raisedInr,
    lender,
    amountInr,
    personName,
    raw: record,
    warnings,
    issueIds: [],
  };
}

/** Build a stable signature for comparing record content after normalizing dates and numbers */
function buildContentSignature(f: NormalizedFiling): string {
  return JSON.stringify({
    id: f.id,
    form: f.form.toLowerCase(),
    filedIso: f.filedIso,
    financialYear: f.financialYear,
    revenueInr: f.revenueInr,
    profitInr: f.profitInr,
    originalUnit: f.originalUnit?.toLowerCase() ?? null,
    capitalInr: f.capitalInr,
    shareholders: f.shareholders,
    shares: f.shares,
    raisedInr: f.raisedInr,
    lender: f.lender?.toLowerCase() ?? null,
    amountInr: f.amountInr,
    personName: f.personName?.toLowerCase() ?? null,
    directors: f.directors,
    note: f.note,
  });
}

export interface DeduplicationResult {
  uniqueFilings: NormalizedFiling[];
  duplicateGroups: DuplicateGroup[];
  wasSourceUnsorted: boolean;
}

/**
 * Deduplicates filings by filing ID. Prefers the record using ISO date format when
 * content is identical after normalization, preserving duplicate records for audit transparency.
 */
export function deduplicateAndSort(filings: NormalizedFiling[]): DeduplicationResult {
  // Detect whether the original array order (excluding duplicate copies) was unsorted by actual date
  let wasSourceUnsorted = false;
  let lastValidTs: number | null = null;
  for (const f of filings) {
    if (f.filedTimestamp !== null) {
      if (lastValidTs !== null && f.filedTimestamp < lastValidTs) {
        wasSourceUnsorted = true;
        break;
      }
      lastValidTs = f.filedTimestamp;
    }
  }

  const byId = new Map<string, NormalizedFiling[]>();
  for (const f of filings) {
    const bucket = byId.get(f.id) ?? [];
    bucket.push(f);
    byId.set(f.id, bucket);
  }

  const uniqueFilings: NormalizedFiling[] = [];
  const duplicateGroups: DuplicateGroup[] = [];

  for (const [id, group] of byId.entries()) {
    if (group.length === 1) {
      uniqueFilings.push(group[0]);
      continue;
    }

    // Prefer ISO-formatted filing date as the canonical representative
    const sortedPreference = [...group].sort((a, b) => {
      if (a.dateFormat === 'iso' && b.dateFormat !== 'iso') return -1;
      if (b.dateFormat === 'iso' && a.dateFormat !== 'iso') return 1;
      return a.rawIndex - b.rawIndex;
    });

    const kept = sortedPreference[0];
    const dups = sortedPreference.slice(1);
    const keptSig = buildContentSignature(kept);
    const contentIdentical = dups.every((d) => buildContentSignature(d) === keptSig);
    const rawDateDiffers = dups.some((d) => d.rawDate !== kept.rawDate);

    duplicateGroups.push({
      id,
      keptFiling: kept,
      duplicateFilings: dups,
      contentIdenticalAfterNormalization: contentIdentical,
      rawDateDiffers,
    });

    uniqueFilings.push(kept);
  }

  // Chronological sort by actual date; stable tie-break by filing ID then rawIndex
  uniqueFilings.sort((a, b) => {
    if (a.filedTimestamp !== null && b.filedTimestamp !== null) {
      if (a.filedTimestamp !== b.filedTimestamp) return a.filedTimestamp - b.filedTimestamp;
    } else if (a.filedTimestamp !== null) {
      return -1;
    } else if (b.filedTimestamp !== null) {
      return 1;
    }
    const idCmp = a.id.localeCompare(b.id);
    return idCmp !== 0 ? idCmp : a.rawIndex - b.rawIndex;
  });

  return { uniqueFilings, duplicateGroups, wasSourceUnsorted };
}
