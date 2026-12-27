import { useState } from 'react';
import { AlertCircle, RotateCcw, Upload, X } from 'lucide-react';
import { safeParseJsonInput } from '../lib/parseFilings';

interface DatasetModalProps {
  open: boolean;
  initialJsonString: string;
  isCustomDataset: boolean;
  onClose: () => void;
  onApplyDataset: (data: unknown, rawText: string) => void;
  onResetDefault: () => void;
}

export function DatasetModal({
  open,
  initialJsonString,
  isCustomDataset,
  onClose,
  onApplyDataset,
  onResetDefault,
}: DatasetModalProps) {
  const [text, setText] = useState(initialJsonString);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleApply() {
    const parsed = safeParseJsonInput(text);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    onApplyDataset(parsed.data, text);
    onClose();
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setText(content);
      setError(null);
    };
    reader.readAsText(file);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B2D]/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dataset-modal-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#D2CEC2] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#ECE9E0] px-5 py-4">
          <div>
            <h2 id="dataset-modal-title" className="text-[16px] font-bold text-[#0F1B2D]">
              Inspect or Test Source JSON
            </h2>
            <p className="text-[12px] text-[#697383]">
              Everything runs locally in your browser. Paste or upload another JSON file to verify empty, invalid, or custom records.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#697383] hover:bg-[#F1EFEA] hover:text-[#0F1B2D] cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#D2CEC2] bg-[#FAF9F6] px-3 py-1.5 text-[12px] font-semibold text-[#0F1B2D] hover:bg-[#F1EFEA] cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              Upload .json file
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setText(JSON.stringify({ company: 'Empty Example Pvt Ltd', filings: [] }, null, 2));
                  setError(null);
                }}
                className="rounded border border-[#E4E0D6] px-2 py-1 text-[#434E5E] hover:bg-[#F1EFEA] cursor-pointer"
              >
                Load empty example
              </button>
              <button
                type="button"
                onClick={() => {
                  setText('{ broken json');
                  setError(null);
                }}
                className="rounded border border-[#E4E0D6] px-2 py-1 text-[#434E5E] hover:bg-[#F1EFEA] cursor-pointer"
              >
                Test invalid JSON
              </button>
            </div>
          </div>

          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError(null);
            }}
            spellCheck={false}
            rows={14}
            className="w-full rounded-xl border border-[#D2CEC2] bg-[#FAF9F6] p-3 font-mono text-[12px] leading-relaxed text-[#0F1B2D] focus:border-[#0F1B2D] focus:bg-white focus:outline-none"
          />

          {error && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#B91C1C]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ECE9E0] bg-[#FAF9F6] px-5 py-3.5">
          <div>
            {isCustomDataset && (
              <button
                type="button"
                onClick={() => {
                  onResetDefault();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D2CEC2] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0F1B2D] hover:bg-[#F1EFEA] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to Tarangini source
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D2CEC2] bg-white px-4 py-1.5 text-[12px] font-semibold text-[#434E5E] hover:bg-[#F1EFEA] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="rounded-lg bg-[#0F1B2D] px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1E2F49] cursor-pointer"
            >
              Process JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
