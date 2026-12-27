import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Search, X } from 'lucide-react';
import type { DataQualityIssue, DuplicateGroup, NormalizedFiling } from '../types/filings';
import { formatDateDisplay, formatInrCompact, formatOriginalAmount } from '../lib/formatters';

interface FilingsTableSectionProps {
  uniqueFilings: NormalizedFiling[];
  duplicateGroups: DuplicateGroup[];
  issues: DataQualityIssue[];
}

function summarizeDetails(f: NormalizedFiling): string {
  const form = f.form.toLowerCase();
  if (form === 'incorporation') {
    const parts: string[] = [];
    if (f.directors.length) parts.push(`Directors: ${f.directors.join(', ')}`);
    if (f.capitalInr !== null) parts.push(`Capital: ${formatInrCompact(f.capitalInr)}`);
    return parts.join(' · ') || 'Incorporation record';
  }
  if (form === 'accounts') {
    const rev = f.revenueInr !== null ? formatInrCompact(f.revenueInr) : formatOriginalAmount(f.rawRevenue, f.originalUnit);
    const prof = f.profitInr !== null ? formatInrCompact(f.profitInr) : formatOriginalAmount(f.rawProfit, f.originalUnit);
    return `Rev: ${rev} · Profit: ${prof} (${f.originalUnit ?? 'no unit'})`;
  }
  if (form === 'annual return') {
    return f.shareholders !== null ? `${f.shareholders} shareholders` : 'Annual return';
  }
  if (form === 'share allotment') {
    return `${f.shares !== null ? f.shares.toLocaleString('en-IN') : '—'} shares · Raised ${formatInrCompact(f.raisedInr)}`;
  }
  if (form === 'loan registered' || form === 'loan repaid') {
    return `${f.lender ?? 'Unknown lender'} · ${formatInrCompact(f.amountInr)}`;
  }
  if (form === 'director joined' || form === 'director left') {
    return f.personName ?? '—';
  }
  return '—';
}

export function FilingsTableSection({
  uniqueFilings,
  duplicateGroups,
  issues,
}: FilingsTableSectionProps) {
  const [search, setSearch] = useState('');
  const [formFilter, setFormFilter] = useState('all');
  const [fyFilter, setFyFilter] = useState('all');
  const [includeDuplicates, setIncludeDuplicates] = useState(false);

  const issueById = useMemo(() => new Map(issues.map((i) => [i.id, i])), [issues]);

  const combinedRows = useMemo(() => {
    if (!includeDuplicates) return uniqueFilings.map((f) => ({ filing: f, isDuplicateCopy: false }));
    const dupRows = duplicateGroups.flatMap((g) =>
      g.duplicateFilings.map((f) => ({ filing: f, isDuplicateCopy: true })),
    );
    return [...uniqueFilings.map((f) => ({ filing: f, isDuplicateCopy: false })), ...dupRows].sort(
      (a, b) => (a.filing.filedIso ?? '').localeCompare(b.filing.filedIso ?? ''),
    );
  }, [uniqueFilings, duplicateGroups, includeDuplicates]);

  const formTypes = useMemo(
    () => [...new Set(uniqueFilings.map((f) => f.form))].sort(),
    [uniqueFilings],
  );
  const financialYears = useMemo(
    () => [...new Set(uniqueFilings.map((f) => f.financialYear).filter((x): x is string => Boolean(x)))].sort(),
    [uniqueFilings],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combinedRows.filter(({ filing }) => {
      if (formFilter !== 'all' && filing.form !== formFilter) return false;
      if (fyFilter !== 'all') {
        if (fyFilter === 'none' && filing.financialYear !== null) return false;
        if (fyFilter !== 'none' && filing.financialYear !== fyFilter) return false;
      }
      if (!q) return true;
      const haystack = [
        filing.id,
        filing.form,
        filing.filedIso ?? '',
        filing.rawDate ?? '',
        filing.financialYear ?? '',
        filing.note ?? '',
        summarizeDetails(filing),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [combinedRows, formFilter, fyFilter, search]);

  function getStatusBadge(f: NormalizedFiling, isDuplicateCopy: boolean) {
    if (isDuplicateCopy) {
      return {
        label: 'Duplicate removed',
        style: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
        high: false,
      };
    }
    if (f.supersededById) {
      return {
        label: `Superseded (${f.supersededById})`,
        style: 'bg-[#F1EFEA] text-[#434E5E] border-[#D2CEC2]',
        high: false,
      };
    }
    if (f.isRevised) {
      return {
        label: 'Revised (used)',
        style: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
        high: false,
      };
    }
    const hasHighIssue = f.issueIds.some((id) => issueById.get(id)?.severity === 'high');
    if (hasHighIssue) {
      return {
        label: 'Flagged anomaly',
        style: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
        high: true,
      };
    }
    const hasMedIssue = f.issueIds.some((id) => issueById.get(id)?.severity === 'medium');
    if (hasMedIssue) {
      return {
        label: 'Normalized / audited',
        style: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
        high: false,
      };
    }
    return {
      label: 'Clean',
      style: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
      high: false,
    };
  }

  return (
    <section id="filings" className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6">
      <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="section-label">Section 07 · Source Ledger</p>
          <h2 className="mt-1 text-[20px] font-bold tracking-tight text-[#0F1B2D]">
            Original Filings
          </h2>
          <p className="mt-1 text-[13px] text-[#697383]">
            Searchable record of supplied MCA filings. Original PDF documents were not provided in the source dataset, so no download links are fabricated.
          </p>
        </div>
        <span className="text-[12px] font-semibold text-[#434E5E] tabular-nums">
          Showing {filtered.length} of {combinedRows.length} filing{combinedRows.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="surface-card overflow-hidden">
        {/* Controls */}
        <div className="flex flex-col gap-3 border-b border-[#ECE9E0] bg-[#FAF9F6] p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#697383]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search filing ID, form, director, lender..."
              className="w-full rounded-lg border border-[#D2CEC2] bg-white py-2 pl-9 pr-8 text-[13px] text-[#0F1B2D] placeholder:text-[#9CA3AF] focus:border-[#0F1B2D] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#697383] hover:text-[#0F1B2D] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by filing type"
              value={formFilter}
              onChange={(e) => setFormFilter(e.target.value)}
              className="rounded-lg border border-[#D2CEC2] bg-white px-3 py-2 text-[12px] font-medium text-[#0F1B2D] focus:border-[#0F1B2D] focus:outline-none"
            >
              <option value="all">All form types</option>
              {formTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by financial year"
              value={fyFilter}
              onChange={(e) => setFyFilter(e.target.value)}
              className="rounded-lg border border-[#D2CEC2] bg-white px-3 py-2 text-[12px] font-medium text-[#0F1B2D] focus:border-[#0F1B2D] focus:outline-none"
            >
              <option value="all">All financial years</option>
              <option value="none">Event-based (No FY)</option>
              {financialYears.map((fy) => (
                <option key={fy} value={fy}>
                  FY {fy}
                </option>
              ))}
            </select>

            {duplicateGroups.length > 0 && (
              <label className="inline-flex items-center gap-2 rounded-lg border border-[#E4E0D6] bg-white px-3 py-2 text-[12px] font-medium text-[#434E5E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeDuplicates}
                  onChange={(e) => setIncludeDuplicates(e.target.checked)}
                  className="rounded border-[#D2CEC2] accent-[#0F1B2D]"
                />
                Show removed duplicates
              </label>
            )}
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#ECE9E0] text-[11px] font-semibold uppercase tracking-wider text-[#697383]">
                <th className="py-3 pl-5 pr-3">Filing ID</th>
                <th className="py-3 px-3">Form</th>
                <th className="py-3 px-3">Filing Date</th>
                <th className="py-3 px-3">Financial Year</th>
                <th className="py-3 px-3">Key Details</th>
                <th className="py-3 pl-3 pr-5">Data-Quality Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EFEA]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#697383]">
                    No filings match your search or filters.
                  </td>
                </tr>
              ) : (
                filtered.map(({ filing, isDuplicateCopy }) => {
                  const status = getStatusBadge(filing, isDuplicateCopy);
                  return (
                    <tr
                      key={`${filing.id}-${filing.rawIndex}-${isDuplicateCopy ? 'dup' : 'uniq'}`}
                      className={isDuplicateCopy ? 'bg-[#FFFBEB]/40 opacity-85' : 'hover:bg-[#FAF9F6]'}
                    >
                      <td className="py-3 pl-5 pr-3 font-mono text-[12px] font-semibold text-[#0F1B2D]">
                        {filing.id}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#0F1B2D]">
                        {filing.form}
                        {filing.note && (
                          <span className="ml-1.5 text-[11px] font-normal text-[#697383]">
                            ({filing.note})
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-[#434E5E] tabular-nums whitespace-nowrap">
                        {formatDateDisplay(filing.filedIso)}
                        {filing.rawDate && filing.rawDate !== filing.filedIso && (
                          <span className="block font-mono text-[10px] text-[#697383]">
                            raw: {filing.rawDate}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-[#434E5E] whitespace-nowrap">
                        {filing.financialYear ? `FY ${filing.financialYear}` : '—'}
                      </td>
                      <td className="py-3 px-3 text-[12px] text-[#434E5E]">
                        {summarizeDetails(filing)}
                      </td>
                      <td className="py-3 pl-3 pr-5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${status.style}`}
                        >
                          {status.high ? (
                            <AlertTriangle className="h-3 w-3" />
                          ) : status.label === 'Clean' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : null}
                          {status.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Compact Cards */}
        <div className="divide-y divide-[#ECE9E0] md:hidden">
          {filtered.length === 0 ? (
            <p className="p-6 text-center text-[13px] text-[#697383]">
              No filings match your search or filters.
            </p>
          ) : (
            filtered.map(({ filing, isDuplicateCopy }) => {
              const status = getStatusBadge(filing, isDuplicateCopy);
              return (
                <div
                  key={`m-${filing.id}-${filing.rawIndex}`}
                  className={`p-4 ${isDuplicateCopy ? 'bg-[#FFFBEB]/40' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[12px] font-bold text-[#0F1B2D]">
                        {filing.id}
                      </span>
                      <span className="ml-2 text-[13px] font-semibold text-[#0F1B2D]">
                        {filing.form}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${status.style}`}
                    >
                      {status.label}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-[#434E5E]">
                    {summarizeDetails(filing)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#697383] tabular-nums">
                    <span>
                      {formatDateDisplay(filing.filedIso)}
                      {filing.rawDate && filing.rawDate !== filing.filedIso ? ` (raw: ${filing.rawDate})` : ''}
                    </span>
                    <span>{filing.financialYear ? `FY ${filing.financialYear}` : 'Event-based'}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
