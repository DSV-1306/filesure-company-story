import { ArrowRightLeft, UserCheck, UserMinus, UserPlus, Users } from 'lucide-react';
import type { DirectorEvent, DirectorRecord, ShareholderPoint } from '../types/filings';
import { formatDateDisplay } from '../lib/formatters';

interface LeadershipSectionProps {
  directors: DirectorRecord[];
  directorEvents: DirectorEvent[];
  shareholders: ShareholderPoint[];
}

export function LeadershipSection({
  directors,
  directorEvents,
  shareholders,
}: LeadershipSectionProps) {
  const maxShareholders = Math.max(1, ...shareholders.map((s) => s.shareholders));

  return (
    <section id="leadership" className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <div className="mb-4">
        <p className="section-label">Section 04</p>
        <h2 className="mt-1 text-[20px] font-bold tracking-tight text-[#0F1B2D]">
          Leadership &amp; Ownership
        </h2>
        <p className="mt-1 text-[13px] text-[#697383]">
          Board appointments, departures, and shareholder counts strictly traceable to filed records. No shareholder names or ownership percentages are invented.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Directors Card */}
        <div className="surface-card p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-[15px] font-bold text-[#0F1B2D]">
              <Users className="h-4.5 w-4.5 text-[#047857]" />
              Board of Directors
            </h3>
            <span className="text-[12px] text-[#697383]">
              {directors.length} recorded individual{directors.length === 1 ? '' : 's'}
            </span>
          </div>

          {directors.length === 0 ? (
            <p className="py-6 text-[13px] text-[#697383]">
              No director records are available in this dataset.
            </p>
          ) : (
            <div className="space-y-2.5">
              {directors.map((d) => {
                const departed = d.recordStatus === 'departure_recorded';
                return (
                  <div
                    key={d.name}
                    className={`flex flex-col justify-between gap-2 rounded-lg border p-3.5 sm:flex-row sm:items-center ${
                      departed
                        ? 'border-[#ECE9E0] bg-[#FAF9F6]'
                        : 'border-[#E4E0D6] bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${
                          departed
                            ? 'bg-[#E5E7EB] text-[#4B5563]'
                            : 'bg-[#ECFDF5] text-[#047857]'
                        }`}
                      >
                        {d.name
                          .split(' ')
                          .map((part) => part[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-bold text-[#0F1B2D]">{d.name}</span>
                          {departed ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#D2CEC2] bg-[#F1EFEA] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#434E5E]">
                              <UserMinus className="h-3 w-3" />
                              Departed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#047857]">
                              <UserCheck className="h-3 w-3" />
                              No departure filed
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[12px] text-[#697383]">{d.roleNote}</p>
                      </div>
                    </div>

                    <div className="pl-12 text-[12px] text-[#434E5E] tabular-nums sm:pl-0 sm:text-right">
                      {d.appointedDateIso && (
                        <p>
                          Joined: <span className="font-medium text-[#0F1B2D]">{formatDateDisplay(d.appointedDateIso)}</span>{' '}
                          <span className="font-mono text-[11px] text-[#697383]">({d.appointedFilingId})</span>
                        </p>
                      )}
                      {d.departedDateIso && (
                        <p className="mt-0.5 text-[#697383]">
                          Left: <span className="font-medium text-[#434E5E]">{formatDateDisplay(d.departedDateIso)}</span>{' '}
                          <span className="font-mono text-[11px]">({d.departedFilingId})</span>
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {directorEvents.length > 0 && (
            <div className="mt-5 border-t border-[#ECE9E0] pt-4">
              <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#697383]">
                <ArrowRightLeft className="h-3.5 w-3.5" />
                Recorded Board Changes
              </p>
              <ul className="space-y-1.5 text-[12px] text-[#434E5E]">
                {directorEvents.map((ev, i) => (
                  <li key={`${ev.filingId}-${ev.name}-${i}`} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      {ev.action === 'left' ? (
                        <UserMinus className="h-3.5 w-3.5 text-[#697383]" />
                      ) : (
                        <UserPlus className="h-3.5 w-3.5 text-[#047857]" />
                      )}
                      <strong className="text-[#0F1B2D]">{ev.name}</strong>{' '}
                      {ev.action === 'initial'
                        ? 'named at incorporation'
                        : ev.action === 'joined'
                          ? 'appointed to the board'
                          : 'resigned / left the board'}
                    </span>
                    <span className="font-mono text-[11px] text-[#697383] tabular-nums">
                      {formatDateDisplay(ev.dateIso)} · {ev.filingId}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-4 rounded-md bg-[#F7F6F2] px-3 py-2 text-[11px] leading-relaxed text-[#697383]">
            <strong>Interpretation note:</strong> “No departure filed” means no resignation filing appears in this dataset — it does not independently confirm current active directorship with the MCA.
          </p>
        </div>

        {/* Shareholders Card */}
        <div className="surface-card p-5 sm:p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-bold text-[#0F1B2D]">Shareholder Count History</h3>
            <span className="text-[11px] font-medium text-[#697383]">Annual returns only</span>
          </div>

          {shareholders.length === 0 ? (
            <p className="py-6 text-[13px] text-[#697383]">
              No Annual return filings containing shareholder counts are available.
            </p>
          ) : (
            <div className="space-y-4">
              {shareholders.map((pt) => {
                const widthPct = Math.max(12, Math.round((pt.shareholders / maxShareholders) * 100));
                return (
                  <div key={pt.filingId}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px]">
                      <div>
                        <span className="font-bold text-[#0F1B2D]">
                          FY {pt.financialYear ?? '—'}
                        </span>
                        <span className="ml-2 font-mono text-[11px] text-[#697383]">
                          {pt.filingId}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 tabular-nums">
                        <span className="text-[15px] font-bold text-[#0F1B2D]">
                          {pt.shareholders} shareholder{pt.shareholders === 1 ? '' : 's'}
                        </span>
                        {pt.deltaFromPrevious !== null && pt.deltaFromPrevious !== 0 && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                              pt.deltaFromPrevious > 0
                                ? 'bg-[#ECFDF5] text-[#047857]'
                                : 'bg-[#FEF2F2] text-[#B91C1C]'
                            }`}
                          >
                            {pt.deltaFromPrevious > 0 ? `+${pt.deltaFromPrevious}` : pt.deltaFromPrevious}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1EFEA]">
                      <div
                        className="h-full rounded-full bg-[#0F1B2D] transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-[#697383]">
                      Filed {formatDateDisplay(pt.dateIso)}
                    </p>
                  </div>
                );
              })}

              <p className="mt-2 rounded-md border border-[#E4E0D6] bg-[#FAF9F6] px-3 py-2 text-[11px] leading-relaxed text-[#697383]">
                Intermediate years without Annual return filings are intentionally omitted rather than forward-filled. Shareholder names and equity percentages are not present in the source JSON.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
