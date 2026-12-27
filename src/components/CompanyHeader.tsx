import { Building2, Calendar, FileStack, ShieldCheck, Info, ArrowRight } from 'lucide-react';
import type { CompanyProfile, ExecutiveMetrics } from '../types/filings';
import { formatDateDisplay, formatInrCompact } from '../lib/formatters';

interface CompanyHeaderProps {
  profile: CompanyProfile;
  metrics: ExecutiveMetrics;
}

export function CompanyHeader({ profile, metrics }: CompanyHeaderProps) {
  return (
    <section id="top" className="border-b border-[#E4E0D6] bg-white">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {profile.sourceNote && (
          <div className="mb-5 inline-flex items-start gap-2 rounded-lg border border-[#E4E0D6] bg-[#F7F6F2] px-3 py-1.5 text-[12px] text-[#434E5E]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#697383]" />
            <span>
              <strong className="font-semibold text-[#0F1B2D]">Source dataset note:</strong>{' '}
              {profile.sourceNote}
            </span>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left: Company Identity & Summary */}
          <div className="lg:col-span-8">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {profile.companyType && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D2CEC2] bg-[#FAF9F6] px-2.5 py-0.5 text-[12px] font-medium text-[#0F1B2D]">
                  <Building2 className="h-3.5 w-3.5 text-[#697383]" />
                  {profile.companyType}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E0D6] bg-[#F7F6F2] px-2.5 py-0.5 text-[12px] font-medium text-[#697383]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#047857]" />
                {profile.status ? `MCA Status: ${profile.status}` : 'Status not provided in source'}
              </span>
            </div>

            <h1 className="text-[28px] font-extrabold leading-[1.15] tracking-tight text-[#0F1B2D] sm:text-[36px]">
              {profile.companyName ?? 'Unnamed Company'}
            </h1>

            {profile.summaryParagraph && (
              <p className="mt-3.5 max-w-[66ch] text-[15px] leading-[1.65] text-[#434E5E] sm:text-[16px]">
                {profile.summaryParagraph}
              </p>
            )}

            {/* Metadata strip — strictly grounded in source JSON */}
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-[#ECE9E0] pt-5 sm:grid-cols-4">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#697383]">
                  CIN
                </dt>
                <dd className="mt-1 font-mono text-[13px] font-medium text-[#0F1B2D]">
                  {profile.cin ?? <span className="font-sans text-[#697383]">Not in source</span>}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#697383]">
                  Incorporated
                </dt>
                <dd className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-[#0F1B2D] tabular-nums">
                  <Calendar className="h-3.5 w-3.5 text-[#697383]" />
                  {formatDateDisplay(profile.incorporationDateIso)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#697383]">
                  First → Latest Filing
                </dt>
                <dd className="mt-1 text-[13px] font-semibold text-[#0F1B2D] tabular-nums">
                  {metrics.firstFilingDateIso && metrics.latestFilingDateIso
                    ? `${metrics.firstFilingDateIso.slice(0, 4)} – ${metrics.latestFilingDateIso.slice(0, 4)}`
                    : 'Unavailable'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#697383]">
                  Initial Capital
                </dt>
                <dd className="mt-1 text-[13px] font-semibold text-[#0F1B2D] tabular-nums">
                  {profile.initialCapitalInr !== null
                    ? formatInrCompact(profile.initialCapitalInr)
                    : 'Not in source'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Right: One-Minute "At a Glance" Brief */}
          <aside className="rounded-xl border border-[#E4E0D6] bg-[#FAF9F6] p-5 lg:col-span-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="section-label flex items-center gap-1.5">
                <FileStack className="h-3.5 w-3.5 text-[#047857]" />
                At a Glance (1-min Read)
              </span>
              <span className="font-mono text-[11px] text-[#697383]">
                {metrics.uniqueFilingCount} filings
              </span>
            </div>

            {profile.atAGlanceBullets.length > 0 ? (
              <ul className="space-y-2.5 text-[13px] leading-[1.55] text-[#334155]">
                {profile.atAGlanceBullets.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#047857]" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-[#697383]">
                Not enough filing events to build an automatic summary.
              </p>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-[#E4E0D6] pt-3.5 text-[12px]">
              <span className="text-[#697383]">
                {metrics.highSeverityIssues > 0
                  ? `${metrics.highSeverityIssues} high-priority finding${metrics.highSeverityIssues === 1 ? '' : 's'}`
                  : 'All checks reviewed'}
              </span>
              <a
                href="#data-quality"
                className="inline-flex items-center gap-1 font-semibold text-[#0F1B2D] hover:text-[#047857]"
              >
                View audit
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
