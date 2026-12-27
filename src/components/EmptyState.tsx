import { AlertCircle, FileQuestion, RotateCcw } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  variant: 'error' | 'empty';
  onReset?: () => void;
  onInspect?: () => void;
}

export function EmptyState({
  title,
  description,
  variant,
  onReset,
  onInspect,
}: EmptyStateProps) {
  const isError = variant === 'error';
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6">
      <div className="surface-card p-8 text-center sm:p-10">
        <div
          className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${
            isError ? 'bg-[#FEF2F2] text-[#B91C1C]' : 'bg-[#F1EFEA] text-[#697383]'
          }`}
        >
          {isError ? <AlertCircle className="h-6 w-6" /> : <FileQuestion className="h-6 w-6" />}
        </div>
        <h2 className="text-[20px] font-bold text-[#0F1B2D]">{title}</h2>
        <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-[#434E5E]">
          {description}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {onInspect && (
            <button
              type="button"
              onClick={onInspect}
              className="rounded-lg bg-[#0F1B2D] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#1E2F49] cursor-pointer"
            >
              Inspect / Edit JSON
            </button>
          )}
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D2CEC2] bg-white px-4 py-2 text-[13px] font-semibold text-[#0F1B2D] hover:bg-[#F7F6F2] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore Tarangini Data
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
