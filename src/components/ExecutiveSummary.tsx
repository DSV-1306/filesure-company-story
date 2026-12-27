import { AlertTriangle, CheckCircle2, FileCheck2, TrendingDown, TrendingUp } from 'lucide-react';
import type { ExecutiveMetrics } from '../types/filings';
import { formatDateShort, formatInrCompact, formatPercent } from '../lib/formatters';

interface ExecutiveSummaryProps {
  metrics: ExecutiveMetrics;
}

type BadgeKind = 'reported' | 'calculated' | 'audited';

function OriginTag({ kind }: { kind: BadgeKind }) {
  const styles: Record<BadgeKind, string> = {
    reported: 'bg-[#F1EFEA] text-[#434E5E] border-[#E4E0D6]',
    calculated: 'bg-[#EFF6FF] text-[#1E40AF] border-[#DBEAFE]',
    audited: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  };
  const labels: Record<BadgeKind, string> = {
    reported: 'Reported',
    calculated: 'Calculated',
    audited: 'Audited',
  };
  return (
    <span
      className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${styles[kind]}`}
    >
      {labels[kind]}
    </span>
  );
}

export function ExecutiveSummary({ metrics }: ExecutiveSummaryProps) {
  const latestFyLabel = metrics.latestFy ? `FY ${metrics.latestFy.financialYear}` : 'No accounts';
  const prevFyLabel = metrics.previousFy ? `FY ${metrics.previousFy.financialYear}` : null;
  const revChange = metrics.yoyRevenueChangePct;
  const isProfitPositive = (metrics.latestProfitInr ?? 0) >= 0;
  const isRevChangePositive = (revChange ?? 0) >= 0;

  return (
    <section id="overview" className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="section-label">Section 01</p>
          <h2 className="mt-1 text-[20px] font-bold tracking-tight text-[#0F1B2D]">
            Executive Summary
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#697383]">
          <OriginTag kind="reported" /> <span>normalized from filing</span>
          <span className="text-[#D2CEC2]">•</span>
          <OriginTag kind="calculated" /> <span>derived ratio/delta</span>
        </div>
      </div>

      {/* Primary KPI row */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Latest Revenue */}
        <div className="surface-card p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#697383]">Latest Revenue</span>
            <OriginTag kind="reported" />
          </div>
          <p className="mt-2.5 text-[28px] font-bold tracking-tight text-[#0F1B2D] tabular-nums">
            {formatInrCompact(metrics.latestRevenueInr)}
          </p>
          <p className="mt-1.5 text-[12px] text-[#697383] tabular-nums">
            {latestFyLabel}
            {metrics.latestFy?.filingId ? (
              <>
                {' · '}
                <span className="font-mono text-[11px] text-[#434E5E]">
                  {metrics.latestFy.filingId}
                </span>
              </>
            ) : null}
          </p>
        </div>

        {/* Latest Profit */}
        <div className="surface-card p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#697383]">Latest Net Profit</span>
            <OriginTag kind="reported" />
          </div>
          <p
            className={`mt-2.5 text-[28px] font-bold tracking-tight tabular-nums ${
              metrics.latestProfitInr === null
                ? 'text-[#697383]'
                : isProfitPositive
                  ? 'text-[#047857]'
                  : 'text-[#B91C1C]'
            }`}
          >
            {formatInrCompact(metrics.latestProfitInr)}
          </p>
          <p className="mt-1.5 text-[12px] text-[#697383] tabular-nums">
            {latestFyLabel}
            {metrics.latestFy?.filedIso ? ` · filed ${formatDateShort(metrics.latestFy.filedIso)}` : ''}
          </p>
        </div>

        {/* Profit Margin */}
        <div className="surface-card p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#697383]">Net Profit Margin</span>
            <OriginTag kind="calculated" />
          </div>
          <p
            className={`mt-2.5 text-[28px] font-bold tracking-tight tabular-nums ${
              metrics.latestMarginPct === null
                ? 'text-[#697383]'
                : metrics.latestMarginPct >= 0
                  ? 'text-[#0F1B2D]'
                  : 'text-[#B91C1C]'
            }`}
          >
            {formatPercent(metrics.latestMarginPct, { decimals: 1 })}
          </p>
          <p className="mt-1.5 text-[12px] text-[#697383]">
            Profit ÷ Revenue ({latestFyLabel})
          </p>
        </div>

        {/* YoY Revenue Change */}
        <div className="surface-card p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#697383]">Revenue Change (YoY)</span>
            <OriginTag kind="calculated" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <p
              className={`text-[28px] font-bold tracking-tight tabular-nums ${
                revChange === null
                  ? 'text-[#697383]'
                  : isRevChangePositive
                    ? 'text-[#047857]'
                    : 'text-[#B91C1C]'
              }`}
            >
              {formatPercent(revChange, { signed: true, decimals: 0 })}
            </p>
            {revChange !== null &&
              (isRevChangePositive ? (
                <TrendingUp className="h-4.5 w-4.5 text-[#047857]" />
              ) : (
                <TrendingDown className="h-4.5 w-4.5 text-[#B91C1C]" />
              ))}
          </div>
          <p className="mt-1.5 text-[12px] text-[#697383]">
            {prevFyLabel ? `vs ${prevFyLabel} (${formatInrCompact(metrics.previousFy?.revenueInr)})` : 'Prior FY unavailable'}
            {metrics.latestFy?.isUnusualMovement ? ' · unusual base' : ''}
          </p>
        </div>
      </div>

      {/* Compact record & audit summary bar */}
      <div className="mt-3.5 grid grid-cols-1 divide-y divide-[#ECE9E0] rounded-xl border border-[#E4E0D6] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="flex items-center gap-3.5 px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F7F6F2] text-[#0F1B2D]">
            <FileCheck2 className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="text-[12px] font-medium text-[#697383]">Unique Filings</p>
            <p className="text-[16px] font-bold text-[#0F1B2D] tabular-nums">
              {metrics.uniqueFilingCount}
              <span className="ml-1.5 text-[12px] font-normal text-[#697383]">
                {metrics.duplicateCount > 0
                  ? `(${metrics.rawFilingCount} raw, ${metrics.duplicateCount} dup removed)`
                  : `(${metrics.rawFilingCount} raw)`}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F7F6F2] text-[#0F1B2D]">
            <CheckCircle2 className="h-4.5 w-4.5 text-[#047857]" />
          </div>
          <div>
            <p className="text-[12px] font-medium text-[#697383]">FY Accounts Available</p>
            <p className="text-[16px] font-bold text-[#0F1B2D] tabular-nums">
              {metrics.financialYearsWithAccounts}
              <span className="ml-1.5 text-[12px] font-normal text-[#697383]">
                {metrics.missingFinancialYears.length > 0
                  ? `(${metrics.missingFinancialYears.length} missing: ${metrics.missingFinancialYears.map((y) => `FY ${y}`).join(', ')})`
                  : 'continuous series'}
              </span>
            </p>
          </div>
        </div>

        <a
          href="#data-quality"
          className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-[#FAF9F6]"
        >
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                metrics.highSeverityIssues > 0 ? 'bg-[#FFFBEB] text-[#B45309]' : 'bg-[#ECFDF5] text-[#047857]'
              }`}
            >
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-[12px] font-medium text-[#697383]">Data-Quality Findings</p>
              <p className="text-[16px] font-bold text-[#0F1B2D] tabular-nums">
                {metrics.totalIssues}
                <span className="ml-1.5 text-[12px] font-normal text-[#92400E]">
                  {metrics.highSeverityIssues > 0 ? `${metrics.highSeverityIssues} high priority` : 'no critical flags'}
                </span>
              </p>
            </div>
          </div>
        </a>
      </div>
    </section>
  );
}
