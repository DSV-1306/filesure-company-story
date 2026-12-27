import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Coins,
  FileBarChart2,
  FileText,
  Landmark,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { TimelineCategory, TimelineEvent } from '../types/filings';
import { formatDateDisplay } from '../lib/formatters';

interface TimelineSectionProps {
  events: TimelineEvent[];
}

const CATEGORY_META: Record<
  TimelineCategory,
  { label: string; icon: LucideIcon; dotBg: string; dotText: string; badge: string }
> = {
  incorporation: {
    label: 'Incorporation',
    icon: Building2,
    dotBg: 'bg-[#0F1B2D]',
    dotText: 'text-white',
    badge: 'bg-[#F1F5F9] text-[#0F1B2D] border-[#CBD5E1]',
  },
  accounts: {
    label: 'Accounts',
    icon: FileBarChart2,
    dotBg: 'bg-[#ECFDF5]',
    dotText: 'text-[#047857]',
    badge: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  },
  annual_return: {
    label: 'Annual Return',
    icon: FileText,
    dotBg: 'bg-[#F1EFEA]',
    dotText: 'text-[#434E5E]',
    badge: 'bg-[#F7F6F2] text-[#434E5E] border-[#E4E0D6]',
  },
  equity: {
    label: 'Equity',
    icon: Coins,
    dotBg: 'bg-[#EFF6FF]',
    dotText: 'text-[#1E40AF]',
    badge: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
  },
  loan: {
    label: 'Loans',
    icon: Landmark,
    dotBg: 'bg-[#FFFBEB]',
    dotText: 'text-[#B45309]',
    badge: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  },
  leadership: {
    label: 'Leadership',
    icon: Users,
    dotBg: 'bg-[#F5F3FF]',
    dotText: 'text-[#5B21B6]',
    badge: 'bg-[#F5F3FF] text-[#5B21B6] border-[#DDD6FE]',
  },
  other: {
    label: 'Other',
    icon: FileText,
    dotBg: 'bg-[#F1EFEA]',
    dotText: 'text-[#697383]',
    badge: 'bg-[#F7F6F2] text-[#697383] border-[#E4E0D6]',
  },
};

const FILTER_OPTIONS: { id: 'all' | TimelineCategory; label: string }[] = [
  { id: 'all', label: 'All Events' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'leadership', label: 'Leadership' },
  { id: 'equity', label: 'Equity' },
  { id: 'loan', label: 'Loans' },
  { id: 'annual_return', label: 'Returns' },
];

export function TimelineSection({ events }: TimelineSectionProps) {
  const [filter, setFilter] = useState<'all' | TimelineCategory>('all');
  const [showAll, setShowAll] = useState(true);

  const filtered = useMemo(() => {
    const base = filter === 'all' ? events : events.filter((e) => e.category === filter);
    return showAll ? base : base.slice(0, 12);
  }, [events, filter, showAll]);

  return (
    <section id="timeline" className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="section-label">Section 03</p>
          <h2 className="mt-1 text-[20px] font-bold tracking-tight text-[#0F1B2D]">
            Company Timeline
          </h2>
          <p className="mt-1 text-[13px] text-[#697383]">
            Sorted chronologically by normalized filing date ({events.length} unique events, duplicates removed).
          </p>
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`shrink-0 rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#0F1B2D] bg-[#0F1B2D] text-white'
                    : 'border-[#E4E0D6] bg-white text-[#434E5E] hover:bg-[#F1EFEA]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="surface-card p-5 sm:p-6">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-[14px] text-[#697383]">
            No timeline events match the selected filter.
          </p>
        ) : (
          <ol className="relative space-y-0 border-l border-[#E4E0D6] pl-6 ml-3.5 sm:ml-4 sm:pl-7">
            {filtered.map((event) => {
              const meta = CATEGORY_META[event.category];
              const Icon = meta.icon;
              return (
                <li key={event.id} className="relative pb-6 last:pb-1">
                  <span
                    className={`absolute -left-[39px] sm:-left-[43px] flex h-7 w-7 items-center justify-center rounded-full border border-white ring-1 ring-[#E4E0D6] ${meta.dotBg} ${meta.dotText}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>

                  <div
                    className={`rounded-lg border p-3.5 transition-colors sm:p-4 ${
                      event.isSuperseded
                        ? 'border-dashed border-[#D2CEC2] bg-[#FAF9F6] opacity-85'
                        : event.warningText && event.category === 'loan'
                          ? 'border-[#FDE68A] bg-[#FFFBEB]/55'
                          : 'border-[#ECE9E0] bg-white hover:bg-[#FAF9F6]/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[12px] font-semibold text-[#0F1B2D] tabular-nums">
                          {formatDateDisplay(event.dateIso)}
                        </span>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                        {event.isRevised && (
                          <span className="inline-flex rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#1E40AF]">
                            Revised
                          </span>
                        )}
                        {event.isSuperseded && (
                          <span className="inline-flex rounded-full border border-[#D2CEC2] bg-[#F1EFEA] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#697383]">
                            Superseded
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-[#697383]">
                        {event.financialYear && (
                          <span className="rounded bg-[#F1EFEA] px-1.5 py-0.5 font-medium text-[#434E5E]">
                            FY {event.financialYear}
                          </span>
                        )}
                        <span className="font-mono font-medium text-[#434E5E]">
                          {event.filingId}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-[14px] font-bold text-[#0F1B2D]">{event.title}</h3>
                      {event.highlightMetric && (
                        <span className="text-[13px] font-bold text-[#0F1B2D] tabular-nums">
                          {event.highlightMetric}
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-[13px] leading-relaxed text-[#434E5E]">
                      {event.description}
                    </p>

                    {event.warningText && (
                      <div className="mt-2.5 flex items-start gap-1.5 rounded-md border border-[#FDE68A]/80 bg-[#FFFBEB] px-2.5 py-1.5 text-[12px] text-[#92400E]">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                        <span>{event.warningText}</span>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {events.length > 12 && filter === 'all' && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setShowAll((s) => !s)}
              className="rounded-lg border border-[#D2CEC2] bg-white px-4 py-1.5 text-[12px] font-semibold text-[#0F1B2D] hover:bg-[#F7F6F2] cursor-pointer"
            >
              {showAll ? 'Show compact view (first 12)' : `Show all ${events.length} events`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
