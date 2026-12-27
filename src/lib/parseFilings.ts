import type { MalformedRecord, RawDataset, RawFilingRecord } from '../types/filings';

export interface ParseResult {
  ok: boolean;
  error: string | null;
  companyName: string | null;
  cin: string | null;
  status: string | null;
  sourceNote: string | null;
  records: { rawIndex: number; record: RawFilingRecord }[];
  malformed: MalformedRecord[];
}

export function safeParseJsonInput(input: string): { ok: boolean; data: unknown; error: string | null } {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, data: null, error: 'Input is empty. Provide a JSON object containing a "filings" array.' };
  }
  try {
    return { ok: true, data: JSON.parse(trimmed), error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to parse JSON.';
    return { ok: false, data: null, error: `Invalid JSON syntax: ${message}` };
  }
}

export function parseDatasetObject(input: unknown): ParseResult {
  if (input === null || input === undefined) {
    return {
      ok: false,
      error: 'No dataset was provided.',
      companyName: null,
      cin: null,
      status: null,
      sourceNote: null,
      records: [],
      malformed: [],
    };
  }

  if (typeof input !== 'object' || Array.isArray(input)) {
    return {
      ok: false,
      error: 'Expected a top-level JSON object with "company" and "filings" fields.',
      companyName: null,
      cin: null,
      status: null,
      sourceNote: null,
      records: [],
      malformed: [],
    };
  }

  const raw = input as RawDataset;
  const companyName = typeof raw.company === 'string' && raw.company.trim() ? raw.company.trim() : null;
  const cin = typeof raw.cin === 'string' && raw.cin.trim() ? raw.cin.trim() : null;
  const status = typeof raw.status === 'string' && raw.status.trim() ? raw.status.trim() : null;
  const sourceNote = typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim() : null;

  if (!Array.isArray(raw.filings)) {
    return {
      ok: false,
      error: 'Missing or invalid "filings" array in the source JSON.',
      companyName,
      cin,
      status,
      sourceNote,
      records: [],
      malformed: [],
    };
  }

  const records: { rawIndex: number; record: RawFilingRecord }[] = [];
  const malformed: MalformedRecord[] = [];

  raw.filings.forEach((entry, rawIndex) => {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
      malformed.push({
        rawIndex,
        reason: 'Filing entry is not a valid JSON object.',
        rawValue: entry,
      });
      return;
    }

    const record = entry as RawFilingRecord;
    const hasId = typeof record.id === 'string' && record.id.trim().length > 0;
    const hasForm = typeof record.form === 'string' && record.form.trim().length > 0;

    if (!hasId && !hasForm) {
      malformed.push({
        rawIndex,
        reason: 'Filing is missing both "id" and "form" fields.',
        rawValue: entry,
      });
      return;
    }

    records.push({ rawIndex, record });
  });

  return {
    ok: true,
    error: null,
    companyName,
    cin,
    status,
    sourceNote,
    records,
    malformed,
  };
}
