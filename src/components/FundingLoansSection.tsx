import { AlertTriangle, Coins, Landmark } from 'lucide-react';
import type { EquityEvent, LoanRecord } from '../types/filings';
import { formatDateDisplay, formatInrCompact, formatInrExact } from '../lib/formatters';

interface FundingLoansSectionProps {
  equityEvents: EquityEvent[];
  loans: LoanRecord[];
  totalEquityRecordedInr: number | null;
  totalLoansRegisteredInr: number | null;
}

export function FundingLoansSection({
  equityEvents,
  loans,
  totalEquityRecordedInr,
  totalLoansRegisteredInr,
}: FundingLoansSectionProps) {
  const anomalyLoans = loans.filter((l) => l.hasChronologyAnomaly);

  return (
    <section id="funding" className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <div className="mb-4">
        <p className="section-label">Section 05</p>
        <h2 className="mt-1 text-[20px] font-bold tracking-tight text-[#0F1B2D]">
          Funding &amp; Loans
        </h2>
        <p className="mt-1 text-[13px] text-[#697383]">
          Equity capital and debt facilities are tracked strictly separately — loans are never treated as equity, and share allotments are never treated as debt.
        </p>
      </div>

      {/* Prominent loan chronology anomaly warning */}
      {anomalyLoans.map((loan) => (
        <div
          key={`${loan.registeredFilingId}-${loan.repaidFilingId}`}
          className="mb-4 flex items-start gap-3 rounded-xl border border-[#F59E0B]/60 bg-[#FFFBEB] p-4 sm:p-5"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FEF3C7] text-[#B45309]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[14px] font-bold text-[#92400E]">
                Chronology Conflict Detected — {loan.lender} Loan
              </h3>
              <span className="rounded-full border border-[#FCD34D] bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#92400E]">
                Unresolved
              </span>
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-[#78350F]">
              Repayment filing{' '}
              <strong className="font-mono">{loan.repaidFilingId}</strong> is dated{' '}
              <strong>{formatDateDisplay(loan.repaidDateIso)}</strong> — which is{' '}
              <strong className="tabular-nums">
                {Math.abs(loan.daysBetweenRegAndRepay ?? 0)} days earlier
              </strong>{' '}
              than registration filing{' '}
              <strong className="font-mono">{loan.registeredFilingId}</strong> dated{' '}
              <strong>{formatDateDisplay(loan.registeredDateIso)}</strong>, both for{' '}
              <strong className="tabular-nums">{formatInrCompact(loan.amountInr)}</strong> (
              {formatInrExact(loan.amountInr)}). Original dates have not been modified automatically.
            </p>
          </div>
        </div>
      ))}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Equity Column */}
        <div className="surface-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-[#ECE9E0] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1E40AF]">
                <Coins className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-[#0F1B2D]">Equity Capital</h3>
                <p className="text-[11px] text-[#697383]">Incorporation capital + share allotments</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#697383]">
                Total Recorded
              </p>
              <p className="text-[20px] font-bold text-[#0F1B2D] tabular-nums">
                {totalEquityRecordedInr !== null ? formatInrCompact(totalEquityRecordedInr) : 'None'}
              </p>
            </div>
          </div>

          {equityEvents.length === 0 ? (
            <p className="py-6 text-[13px] text-[#697383]">No equity filings recorded.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {equityEvents.map((ev) => (
                <div
                  key={ev.filingId}
                  className="rounded-lg border border-[#ECE9E0] bg-[#FAF9F6] p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#1E40AF]">
                        {ev.type === 'initial_capital' ? 'Initial Capital' : 'Share Allotment'}
                      </span>
                      <p className="mt-1.5 text-[13px] font-semibold text-[#0F1B2D]">{ev.label}</p>
                    </div>
                    <p className="text-[16px] font-bold text-[#0F1B2D] tabular-nums">
                      {formatInrCompact(ev.amountInr)}
                    </p>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#434E5E] tabular-nums">
                    <span>{formatDateDisplay(ev.dateIso)}</span>
                    <span className="font-mono text-[11px] text-[#697383]">{ev.filingId}</span>
                    {ev.shares !== null && (
                      <span>{ev.shares.toLocaleString('en-IN')} shares</span>
                    )}
                    {ev.impliedPricePerShare !== null && (
                      <span className="text-[#1E40AF]">
                        ₹{ev.impliedPricePerShare.toLocaleString('en-IN')}/share{' '}
                        <span className="text-[10px] text-[#697383]">(calculated)</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Debt / Loans Column */}
        <div className="surface-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-[#ECE9E0] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFFBEB] text-[#B45309]">
                <Landmark className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-[#0F1B2D]">Debt &amp; Loans</h3>
                <p className="text-[11px] text-[#697383]">Registered charges and repayments</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#697383]">
                Registered Amount
              </p>
              <p className="text-[20px] font-bold text-[#0F1B2D] tabular-nums">
                {totalLoansRegisteredInr !== null ? formatInrCompact(totalLoansRegisteredInr) : 'None'}
              </p>
            </div>
          </div>

          {loans.length === 0 ? (
            <p className="py-6 text-[13px] text-[#697383]">No loan filings recorded.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {loans.map((loan, idx) => (
                <div
                  key={`${loan.lender}-${idx}`}
                  className={`rounded-lg border p-3.5 ${
                    loan.hasChronologyAnomaly
                      ? 'border-[#FDE68A] bg-[#FFFBEB]/60'
                      : 'border-[#ECE9E0] bg-[#FAF9F6]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#92400E]">
                        Debt Facility
                      </span>
                      <p className="mt-1.5 text-[14px] font-bold text-[#0F1B2D]">{loan.lender}</p>
                    </div>
                    <p className="text-[16px] font-bold text-[#0F1B2D] tabular-nums">
                      {formatInrCompact(loan.amountInr)}
                    </p>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#E4E0D6]/80 pt-3 text-[12px] sm:grid-cols-2">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#697383]">
                        Registered
                      </p>
                      <p className="mt-0.5 font-semibold text-[#0F1B2D] tabular-nums">
                        {formatDateDisplay(loan.registeredDateIso)}
                      </p>
                      {loan.registeredFilingId && (
                        <p className="font-mono text-[11px] text-[#697383]">
                          {loan.registeredFilingId}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#697383]">
                        Repaid
                      </p>
                      <p
                        className={`mt-0.5 font-semibold tabular-nums ${
                          loan.hasChronologyAnomaly ? 'text-[#B45309]' : 'text-[#0F1B2D]'
                        }`}
                      >
                        {formatDateDisplay(loan.repaidDateIso)}
                      </p>
                      {loan.repaidFilingId && (
                        <p className="font-mono text-[11px] text-[#697383]">
                          {loan.repaidFilingId}
                        </p>
                      )}
                    </div>
                  </div>

                  {loan.hasChronologyAnomaly && (
                    <p className="mt-2.5 text-[11px] font-medium text-[#92400E]">
                      Chronology anomaly: recorded repayment precedes registration by{' '}
                      {Math.abs(loan.daysBetweenRegAndRepay ?? 0)} days. Verify against original MCA charge documents.
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
