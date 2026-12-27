import { Database, AlertTriangle, FileJson } from 'lucide-react';

interface NavbarProps {
  companyName: string | null;
  highSeverityCount: number;
  isCustomDataset: boolean;
  onOpenDatasetModal: () => void;
}

const NAV_ITEMS = [
  { href: '#overview', label: 'Overview' },
  { href: '#financials', label: 'Financials' },
  { href: '#timeline', label: 'Timeline' },
  { href: '#leadership', label: 'Leadership' },
  { href: '#funding', label: 'Funding & Loans' },
  { href: '#data-quality', label: 'Data Quality' },
  { href: '#filings', label: 'Filings' },
];

export function Navbar({
  companyName,
  highSeverityCount,
  isCustomDataset,
  onOpenDatasetModal,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#E4E0D6] bg-[#FFFFFF]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <a href="#top" className="flex shrink-0 items-center gap-2.5 group">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F1B2D] text-white shadow-xs transition-transform group-hover:scale-[1.03]">
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" aria-hidden="true">
              <path d="M5 5.5H19V8.5H8.5V11H16V14H8.5V18.5H5V5.5Z" fill="#FFFFFF" />
              <circle cx="17.5" cy="16.5" r="2.5" fill="#10B981" />
            </svg>
          </span>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-[15px] font-bold tracking-tight text-[#0F1B2D]">FileSure</span>
              <span className="hidden rounded border border-[#E4E0D6] bg-[#F7F6F2] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#697383] sm:inline-block">
                Company Story
              </span>
            </div>
            {companyName && (
              <p className="hidden max-w-[200px] truncate text-[11px] text-[#697383] lg:block">
                {companyName}
              </p>
            )}
          </div>
        </a>

        <nav className="hidden items-center gap-1 xl:flex" aria-label="Report sections">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-md px-2.5 py-1.5 text-[13px] font-medium text-[#434E5E] transition-colors hover:bg-[#F1EFEA] hover:text-[#0F1B2D]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {highSeverityCount > 0 && (
            <a
              href="#data-quality"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-[12px] font-semibold text-[#92400E] transition-colors hover:bg-[#FEF3C7]"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-[#B45309]" />
              <span>{highSeverityCount} flagged</span>
            </a>
          )}

          <button
            type="button"
            onClick={onOpenDatasetModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D2CEC2] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0F1B2D] transition-colors hover:bg-[#F7F6F2] cursor-pointer"
          >
            {isCustomDataset ? (
              <FileJson className="h-3.5 w-3.5 text-[#047857]" />
            ) : (
              <Database className="h-3.5 w-3.5 text-[#697383]" />
            )}
            <span className="hidden sm:inline">{isCustomDataset ? 'Custom JSON' : 'Inspect JSON'}</span>
            <span className="sm:hidden">JSON</span>
          </button>
        </div>
      </div>

      {/* Compact scrollable section links on tablet/mobile */}
      <div className="border-t border-[#ECE9E0] bg-[#FAF9F6] xl:hidden">
        <nav
          className="no-scrollbar mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-1.5 sm:px-6"
          aria-label="Report sections"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="shrink-0 rounded-md px-2.5 py-1 text-[12px] font-medium text-[#434E5E] transition-colors hover:bg-[#EAE6DC] hover:text-[#0F1B2D]"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
