import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldAlert,
} from 'lucide-react';
import type {
  DataQualityCategory,
  DataQualityIssue,
  DataQualitySeverity,
} from '../types/filings';

interface DataQualitySectionProps {
  issues: DataQualityIssue[];
}

const SEVERITY_META: Record<
  DataQualitySeverity,
  { label: string; badge: string; border: string; icon: typeof AlertTriangle; iconClass: string }
> = {
  high: {
    label: 'High Priority',
    badge: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    border: 'border-l-[#DC2626]',
    icon: ShieldAlert,
    iconClass: 'text-[#B91C1C]',
  },
  medium: {
    label: 'Medium',
    badge: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    border: 'border-l-[#D97706]',
    icon: AlertTriangle,
    iconClass: 'text-[#B45309]',
  },
  info: {
    label: 'Audit Note',
    badge: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
    border: 'border-l-[#64748B]',
    icon: Info,
    iconClass: 'text-[#475569]',
  },
};

export function DataQualitySection({ issues }: DataQualitySectionProps) {
  const [severityFilter, setSeverityFilter] = useState<'all' | DataQualitySeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DataQualityCategory>('all');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(issues.filter((i) => i.severity === 'high').map((i) => i.id)),
  );

  const categories = useMemo(
    () => [...new Set(issues.map((i) => i.category))],
    [issues],
  );

  const filtered = useMemo(() => {
    return issues.filter((issue) => {
      if (severityFilter !== 'all' && issue.severity !== severityFilter) return false;
      if (categoryFilter !== 'all' && issue.category !== categoryFilter) return false;
      return true;
    });
  }, [issues, severityFilter, categoryFilter]);

  const counts = useMemo(
    () => ({
      high: issues.filter((i) => i.severity === 'high').length,
      medium: issues.filter((i) => i.severity === 'medium').length,
      info: issues.filter((i) => i.severity === 'info').length,
      unresolved: issues.filter((i) => i.unresolved).length,
    }),
    [issues],
  );

  function toggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <section id="data-quality" className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="section-label">Section 06 · Audit Report</p>
          <h2 className="mt-1 text-[20px] font-bold tracking-tight text-[#0F1B2D]">
            Data Quality &amp; Anomalies
          </h2>
          <p className="mt-1 text-[13px] text-[#697383]">
            Every detected inconsistency is preserved, explained in plain English, and traced to its original filing ID. Handled items remain visible for full transparency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12px] tabular-nums">
          <span className="rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 font-semibold text-[#B91C1C]">
            {counts.high} High
          </span>
          <span className="rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 font-semibold text-[#92400E]">
            {counts.medium} Medium
          </span>
          <span className="rounded-full border border-[#CBD5E1] bg-[#F1F5F9] px-2.5 py-1 font-semibold text-[#334155]">
            {counts.info} Info
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-xl border border-[#E4E0D6] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'high', 'medium', 'info'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                severityFilter === sev
                  ? 'bg-[#0F1B2D] text-white'
                  : 'bg-[#F7F6F2] text-[#434E5E] hover:bg-[#EAE6DC]'
              }`}
            >
              {sev === 'all' ? `All (${issues.length})` : sev === 'high' ? `High (${counts.high})` : sev === 'medium' ? `Medium (${counts.medium})` : `Info (${counts.info})`}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="dq-category" className="text-[12px] text-[#697383]">
            Category:
          </label>
          <select
            id="dq-category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | DataQualityCategory)}
            className="rounded-md border border-[#D2CEC2] bg-white px-2.5 py-1 text-[12px] font-medium text-[#0F1B2D] focus:border-[#0F1B2D] focus:outline-none"
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card p-8 text-center text-[14px] text-[#697383]">
          No data-quality findings match the selected filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((issue) => {
            const meta = SEVERITY_META[issue.severity];
            const Icon = meta.icon;
            const expanded = expandedIds.has(issue.id);

            return (
              <article
                key={issue.id}
                className={`surface-card overflow-hidden border-l-4 ${meta.border}`}
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(issue.id)}
                  aria-expanded={expanded}
                  className="flex w-full items-start justify-between gap-3 p-4 text-left transition-colors hover:bg-[#FAF9F6] sm:p-5 cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <Icon className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${meta.iconClass}`} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                        <span className="rounded bg-[#F1EFEA] px-2 py-0.5 text-[10px] font-semibold text-[#434E5E]">
                          {issue.category}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            issue.unresolved
                              ? 'bg-[#FFFBEB] text-[#92400E]'
                              : 'bg-[#ECFDF5] text-[#047857]'
                          }`}
                        >
                          {!issue.unresolved && <CheckCircle2 className="h-3 w-3" />}
                          {issue.unresolved ? 'Unresolved' : 'Handled'}
                        </span>
                      </div>

                      <h3 className="mt-1.5 text-[15px] font-bold text-[#0F1B2D]">
                        {issue.title}
                      </h3>

                      {issue.filingIds.length > 0 && (
                        <p className="mt-1 text-[11px] text-[#697383]">
                          Filing{issue.filingIds.length === 1 ? '' : 's'}:{' '}
                          <span className="font-mono font-medium text-[#434E5E]">
                            {issue.filingIds.join(', ')}
                          </span>
                          {issue.financialYear ? ` · FY ${issue.financialYear}` : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  <span className="mt-1 shrink-0 text-[#697383]">
                    {expanded ? (
                      <ChevronUp className="h-4.5 w-4.5" />
                    ) : (
                      <ChevronDown className="h-4.5 w-4.5" />
                    )}
                  </span>
                </button>

                {expanded && (
                  <div className="border-t border-[#ECE9E0] bg-[#FAF9F6]/70 px-4 py-4 sm:px-5 sm:py-5">
                    <dl className="grid gap-4 text-[13px] leading-relaxed md:grid-cols-2">
                      <div>
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-[#697383]">
                          1. What the original filing says
                        </dt>
                        <dd className="mt-1 text-[#0F1B2D]">{issue.originalSays}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-[#697383]">
                          2. What the issue is
                        </dt>
                        <dd className="mt-1 text-[#0F1B2D]">{issue.whatIsWrong}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-[#697383]">
                          3. Why it matters
                        </dt>
                        <dd className="mt-1 text-[#434E5E]">{issue.whyItMatters}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-[#697383]">
                          4. What this application did
                        </dt>
                        <dd className="mt-1 text-[#0F1B2D]">{issue.whatAppDid}</dd>
                      </div>
                    </dl>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E0D6] pt-3 text-[12px]">
                      <span className="font-semibold text-[#434E5E]">
                        5. Resolution status:{' '}
                        <span
                          className={
                            issue.unresolved ? 'text-[#92400E]' : 'text-[#047857]'
                          }
                        >
                          {issue.statusLabel}
                        </span>
                      </span>
                    </div>

                    {issue.trace && issue.trace.length > 0 && (
                      <div className="mt-3 overflow-x-auto rounded-lg border border-[#E4E0D6] bg-white">
                        <table className="w-full min-w-[560px] text-left text-[11px]">
                          <thead>
                            <tr className="border-b border-[#ECE9E0] bg-[#FAF9F6] text-[10px] font-semibold uppercase tracking-wider text-[#697383]">
                              <th className="py-2 px-3">Filing ID</th>
                              <th className="py-2 px-3">Original Value</th>
                              <th className="py-2 px-3">Unit</th>
                              <th className="py-2 px-3">Normalized Value</th>
                              <th className="py-2 px-3">Rule Applied</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F1EFEA] font-mono text-[#334155]">
                            {issue.trace.map((t, i) => (
                              <tr key={`${t.filingId}-${i}`}>
                                <td className="py-2 px-3 font-semibold text-[#0F1B2D]">
                                  {t.filingId}
                                </td>
                                <td className="py-2 px-3">{t.originalValue ?? '—'}</td>
                                <td className="py-2 px-3 font-sans">{t.originalUnit ?? '—'}</td>
                                <td className="py-2 px-3">{t.normalizedValue ?? '—'}</td>
                                <td className="py-2 px-3 font-sans text-[#434E5E]">{t.rule}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
