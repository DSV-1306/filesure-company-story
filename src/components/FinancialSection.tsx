import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, FileEdit, HelpCircle } from 'lucide-react';
import type { FinancialYearPoint } from '../types/filings';
import {
  formatDateDisplay,
  formatInrCompact,
  formatOriginalAmount,
  formatPercent,
} from '../lib/formatters';

interface FinancialSectionProps {
  series: FinancialYearPoint[];
  missingYears: string[];
}

type ChartMode = 'combined' | 'revenue' | 'profit' | 'margin';

interface TooltipPayloadItem {
  payload: FinancialYearPoint;
}

function CustomFinancialTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0].payload;

  return (
    <div className="max-w-[290px] rounded-xl border border-[#D2CEC2] bg-white p-3.5 text-[12px] shadow-lg">
      <div className="flex items-center justify-between gap-2 border-b border-[#ECE9E0] pb-2">
        <span className="font-bold text-[#0F1B2D]">FY {p.financialYear}</span>
        {p.hasData && p.filingId && (
          <span className="font-mono text-[11px] text-[#697383]">{p.filingId}</span>
        )}
      </div>

      {!p.hasData ? (
        <div className="pt-2.5 text-[#697383]">
          <p className="font-semibold text-[#92400E]">No accounts filing available</p>
          <p className="mt-1 leading-relaxed">
            Left blank intentionally — not interpolated and not treated as ₹0.
          </p>
        </div>
      ) : (
        <div className="space-y-2 pt-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#697383]">
                Revenue
              </p>
              <p className="text-[14px] font-bold text-[#0F1B2D] tabular-nums">
                {formatInrCompact(p.revenueInr)}
              </p>
              <p className="text-[10px] text-[#697383]">
                Raw: {formatOriginalAmount(p.rawRevenue, p.originalUnit)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#697383]">
                Net Profit
              </p>
              <p
                className={`text-[14px] font-bold tabular-nums ${
                  p.isLoss ? 'text-[#B91C1C]' : 'text-[#047857]'
                }`}
              >
                {formatInrCompact(p.profitInr)}
              </p>
              <p className="text-[10px] text-[#697383]">
                Raw: {formatOriginalAmount(p.rawProfit, p.originalUnit)}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#ECE9E0] pt-2 text-[11px] text-[#434E5E] tabular-nums">
            <span>
              Margin:{' '}
              <strong className={p.isLoss ? 'text-[#B91C1C]' : 'text-[#0F1B2D]'}>
                {formatPercent(p.profitMarginPct, { decimals: 1 })}
              </strong>
            </span>
            {p.yoyRevenueChangePct !== null && (
              <span>
                YoY:{' '}
                <strong
                  className={p.yoyRevenueChangePct < 0 ? 'text-[#B91C1C]' : 'text-[#047857]'}
                >
                  {formatPercent(p.yoyRevenueChangePct, { signed: true, decimals: 1 })}
                </strong>
              </span>
            )}
          </div>

          {p.isRevised && p.supersededFiling && (
            <div className="rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1.5 text-[11px] text-[#1E3A8A]">
              <strong>Revised filing selected.</strong> Original{' '}
              <span className="font-mono">{p.supersededFiling.id}</span> reported{' '}
              {formatInrCompact(p.supersededFiling.revenueInr)} rev /{' '}
              {formatInrCompact(p.supersededFiling.profitInr)} profit.
            </div>
          )}

          {p.isUnusualMovement && (
            <div className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1.5 text-[11px] text-[#92400E]">
              <strong>Unusual movement:</strong> Sharp change vs FY {p.yoyRevenuePreviousFy}. Figures shown as reported without modification.
            </div>
          )}

          <p className="text-[10px] text-[#697383]">
            Filed {formatDateDisplay(p.filedIso)}
            {p.rawDate && p.rawDate !== p.filedIso ? ` (raw: ${p.rawDate})` : ''}
          </p>
        </div>
      )}
    </div>
  );
}

const CHART_TABS: { id: ChartMode; label: string }[] = [
  { id: 'combined', label: 'Revenue & Profit' },
  { id: 'revenue', label: 'Revenue' },
  { id: 'profit', label: 'Profit / Loss' },
  { id: 'margin', label: 'Margin %' },
];

export function FinancialSection({ series, missingYears }: FinancialSectionProps) {
  const [mode, setMode] = useState<ChartMode>('combined');

  if (series.length === 0) {
    return (
      <section id="financials" className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
        <p className="section-label">Section 02</p>
        <h2 className="mt-1 text-[20px] font-bold tracking-tight text-[#0F1B2D]">
          Financial Performance
        </h2>
        <div className="surface-card mt-4 p-8 text-center text-[14px] text-[#697383]">
          No Accounts filings are available in this dataset to plot financial performance.
        </div>
      </section>
    );
  }

  const revisedYears = series.filter((p) => p.isRevised);
  const unusualDrop = series.find((p) => p.isUnusualMovement && (p.yoyRevenueChangePct ?? 0) < 0);
  const nextAfterDrop = unusualDrop
    ? series.find((p) => p.sortYear === unusualDrop.sortYear + 1 && p.hasData)
    : undefined;
  const prevBeforeDrop = unusualDrop
    ? series.find((p) => p.sortYear === unusualDrop.sortYear - 1 && p.hasData)
    : undefined;

  return (
    <section id="financials" className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="section-label">Section 02</p>
          <h2 className="mt-1 text-[20px] font-bold tracking-tight text-[#0F1B2D]">
            Financial Performance
          </h2>
          <p className="mt-1 text-[13px] text-[#697383]">
            All figures normalized to INR before comparison (displayed in Crores on axis, exact units in tooltips).
          </p>
        </div>

        {/* View switcher */}
        <div
          className="inline-flex w-full overflow-x-auto rounded-lg border border-[#E4E0D6] bg-[#F1EFEA] p-1 sm:w-auto"
          role="tablist"
          aria-label="Financial chart view"
        >
          {CHART_TABS.map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={`flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-[12px] font-semibold transition-all cursor-pointer sm:flex-none ${
                  active
                    ? 'bg-white text-[#0F1B2D] shadow-xs'
                    : 'text-[#697383] hover:text-[#0F1B2D]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Chart Card */}
      <div className="surface-card p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-[12px]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[#434E5E]">
            {(mode === 'combined' || mode === 'revenue') && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0F1B2D]" />
                Revenue (₹ Cr)
              </span>
            )}
            {(mode === 'combined' || mode === 'profit') && (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#047857]" />
                  Net Profit
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#B91C1C]" />
                  Net Loss
                </span>
              </>
            )}
            {mode === 'margin' && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-[#047857]" />
                Profit Margin (%)
              </span>
            )}
            {unusualDrop && (
              <span className="inline-flex items-center gap-1.5 text-[#92400E]">
                <span className="h-2.5 w-2.5 rounded-xs border border-[#D97706] bg-[#F59E0B]" />
                Flagged anomaly
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {revisedYears.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#1E40AF]">
                <FileEdit className="h-3 w-3" />
                Revised: {revisedYears.map((y) => `FY ${y.financialYear}`).join(', ')}
              </span>
            )}
            {missingYears.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#E4E0D6] bg-[#F7F6F2] px-2 py-0.5 text-[11px] font-medium text-[#697383]">
                <HelpCircle className="h-3 w-3" />
                Missing: {missingYears.map((y) => `FY ${y}`).join(', ')}
              </span>
            )}
          </div>
        </div>

        <div className="h-[300px] w-full sm:h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            {mode === 'combined' ? (
              <ComposedChart data={series} margin={{ top: 10, right: 12, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECE9E0" vertical={false} />
                <XAxis
                  dataKey="financialYear"
                  tick={{ fill: '#434E5E', fontSize: 11 }}
                  axisLine={{ stroke: '#D2CEC2' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#697383', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `₹${v}`}
                  unit=" Cr"
                  width={68}
                />
                <Tooltip content={<CustomFinancialTooltip />} />
                <ReferenceLine y={0} stroke="#9CA3AF" strokeWidth={1} />
                <Bar
                  dataKey="revenueCrores"
                  name="Revenue"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={42}
                >
                  {series.map((entry) => (
                    <Cell
                      key={`rev-${entry.financialYear}`}
                      fill={
                        !entry.hasData
                          ? 'transparent'
                          : entry.isUnusualMovement && (entry.yoyRevenueChangePct ?? 0) < 0
                            ? '#D97706'
                            : entry.isRevised
                              ? '#1E3A5F'
                              : '#0F1B2D'
                      }
                    />
                  ))}
                </Bar>
                <Line
                  type="monotone"
                  dataKey="profitCrores"
                  name="Profit"
                  stroke="#047857"
                  strokeWidth={2.5}
                  connectNulls={false}
                  dot={(props) => {
                    const { cx, cy, payload } = props as {
                      cx?: number;
                      cy?: number;
                      payload?: FinancialYearPoint;
                    };
                    if (cx === undefined || cy === undefined || !payload?.hasData || payload.profitCrores === null) {
                      return <g key={`empty-${payload?.financialYear}`} />;
                    }
                    return (
                      <circle
                        key={`dot-${payload.financialYear}`}
                        cx={cx}
                        cy={cy}
                        r={4.5}
                        fill={payload.isLoss ? '#B91C1C' : '#047857'}
                        stroke="#FFFFFF"
                        strokeWidth={1.75}
                      />
                    );
                  }}
                />
              </ComposedChart>
            ) : mode === 'revenue' ? (
              <BarChart data={series} margin={{ top: 10, right: 12, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECE9E0" vertical={false} />
                <XAxis
                  dataKey="financialYear"
                  tick={{ fill: '#434E5E', fontSize: 11 }}
                  axisLine={{ stroke: '#D2CEC2' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#697383', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `₹${v}`}
                  unit=" Cr"
                  width={68}
                />
                <Tooltip content={<CustomFinancialTooltip />} />
                <Bar dataKey="revenueCrores" name="Revenue" radius={[4, 4, 0, 0]} maxBarSize={48}>
                  {series.map((entry) => (
                    <Cell
                      key={`revo-${entry.financialYear}`}
                      fill={
                        entry.isUnusualMovement && (entry.yoyRevenueChangePct ?? 0) < 0
                          ? '#D97706'
                          : '#0F1B2D'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            ) : mode === 'profit' ? (
              <BarChart data={series} margin={{ top: 10, right: 12, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECE9E0" vertical={false} />
                <XAxis
                  dataKey="financialYear"
                  tick={{ fill: '#434E5E', fontSize: 11 }}
                  axisLine={{ stroke: '#D2CEC2' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#697383', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `₹${v}`}
                  unit=" Cr"
                  width={68}
                />
                <Tooltip content={<CustomFinancialTooltip />} />
                <ReferenceLine y={0} stroke="#697383" strokeWidth={1.25} />
                <Bar dataKey="profitCrores" name="Net Profit" radius={[4, 4, 4, 4]} maxBarSize={48}>
                  {series.map((entry) => (
                    <Cell
                      key={`prof-${entry.financialYear}`}
                      fill={entry.isLoss ? '#B91C1C' : '#047857'}
                    />
                  ))}
                </Bar>
              </BarChart>
            ) : (
              <LineChart data={series} margin={{ top: 10, right: 12, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECE9E0" vertical={false} />
                <XAxis
                  dataKey="financialYear"
                  tick={{ fill: '#434E5E', fontSize: 11 }}
                  axisLine={{ stroke: '#D2CEC2' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#697383', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="%"
                  width={56}
                />
                <Tooltip content={<CustomFinancialTooltip />} />
                <ReferenceLine y={0} stroke="#697383" strokeDasharray="4 4" />
                <Line
                  type="monotone"
                  dataKey="profitMarginPct"
                  name="Net Profit Margin"
                  stroke="#047857"
                  strokeWidth={2.5}
                  connectNulls={false}
                  dot={(props) => {
                    const { cx, cy, payload } = props as {
                      cx?: number;
                      cy?: number;
                      payload?: FinancialYearPoint;
                    };
                    if (cx === undefined || cy === undefined || !payload?.hasData || payload.profitMarginPct === null) {
                      return <g key={`mempty-${payload?.financialYear}`} />;
                    }
                    return (
                      <circle
                        key={`mdot-${payload.financialYear}`}
                        cx={cx}
                        cy={cy}
                        r={4.5}
                        fill={payload.isLoss ? '#B91C1C' : '#047857'}
                        stroke="#FFFFFF"
                        strokeWidth={1.75}
                      />
                    );
                  }}
                />
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Anomaly Callout Banner (only rendered if detected) */}
        {unusualDrop && (
          <div className="mt-5 flex items-start gap-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-[13px] leading-relaxed text-[#78350F]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
            <div>
              <span className="font-semibold text-[#92400E]">
                Unusual reported movement in FY {unusualDrop.financialYear}:
              </span>{' '}
              Revenue fell from{' '}
              <strong className="tabular-nums">
                {formatInrCompact(prevBeforeDrop?.revenueInr)}
              </strong>{' '}
              ({formatOriginalAmount(prevBeforeDrop?.rawRevenue, prevBeforeDrop?.originalUnit)}) to{' '}
              <strong className="tabular-nums">{formatInrCompact(unusualDrop.revenueInr)}</strong> (
              {formatOriginalAmount(unusualDrop.rawRevenue, unusualDrop.originalUnit)}), a{' '}
              <strong className="tabular-nums">
                {formatPercent(unusualDrop.yoyRevenueChangePct, { signed: true, decimals: 1 })}
              </strong>{' '}
              change
              {nextAfterDrop ? (
                <>
                  , before rebounding to{' '}
                  <strong className="tabular-nums">
                    {formatInrCompact(nextAfterDrop.revenueInr)}
                  </strong>{' '}
                  in FY {nextAfterDrop.financialYear}.
                </>
              ) : (
                '.'
              )}{' '}
              Values are shown as reported without assuming a unit error. Notice the net profit margin stayed nearly flat across those years.
            </div>
          </div>
        )}

        {/* Year-by-year verifiable financial table */}
        <div className="mt-6 overflow-x-auto border-t border-[#ECE9E0] pt-4">
          <table className="w-full min-w-[680px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#ECE9E0] text-[11px] font-semibold uppercase tracking-wider text-[#697383]">
                <th className="py-2.5 pr-4">Financial Year</th>
                <th className="py-2.5 px-3">Filing ID</th>
                <th className="py-2.5 px-3 text-right">Revenue (INR)</th>
                <th className="py-2.5 px-3 text-right">Profit (INR)</th>
                <th className="py-2.5 px-3 text-right">Margin</th>
                <th className="py-2.5 px-3 text-right">Original Reported</th>
                <th className="py-2.5 pl-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EFEA] tabular-nums">
              {series.map((p) => (
                <tr
                  key={p.financialYear}
                  className={
                    !p.hasData
                      ? 'bg-[#FAF9F6] text-[#697383]'
                      : p.isUnusualMovement && (p.yoyRevenueChangePct ?? 0) < 0
                        ? 'bg-[#FFFBEB]/60'
                        : 'hover:bg-[#FAF9F6]'
                  }
                >
                  <td className="py-2.5 pr-4 font-semibold text-[#0F1B2D]">
                    FY {p.financialYear}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[12px] text-[#434E5E]">
                    {p.filingId ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold text-[#0F1B2D]">
                    {p.hasData ? formatInrCompact(p.revenueInr) : <span className="italic text-[#697383]">Unavailable</span>}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-semibold ${
                      !p.hasData
                        ? 'italic text-[#697383]'
                        : p.isLoss
                          ? 'text-[#B91C1C]'
                          : 'text-[#047857]'
                    }`}
                  >
                    {p.hasData ? formatInrCompact(p.profitInr) : 'Unavailable'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-[#434E5E]">
                    {p.hasData ? formatPercent(p.profitMarginPct, { decimals: 1 }) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-[12px] text-[#697383]">
                    {p.hasData ? formatOriginalAmount(p.rawRevenue, p.originalUnit) : 'No filing'}
                  </td>
                  <td className="py-2.5 pl-3">
                    {!p.hasData ? (
                      <span className="inline-flex rounded-full border border-[#E4E0D6] bg-white px-2 py-0.5 text-[11px] font-medium text-[#697383]">
                        Missing FY
                      </span>
                    ) : p.isRevised ? (
                      <span className="inline-flex rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1E40AF]">
                        Revised ({p.supersededFiling?.id} replaced)
                      </span>
                    ) : p.isUnusualMovement && (p.yoyRevenueChangePct ?? 0) < 0 ? (
                      <span className="inline-flex rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-semibold text-[#92400E]">
                        Unusual drop
                      </span>
                    ) : p.isLoss ? (
                      <span className="inline-flex rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-medium text-[#B91C1C]">
                        Net loss
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#697383]">Normalized</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
