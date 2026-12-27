import { useMemo, useState } from 'react';
import defaultFilings from './data/filings.json';
import { processCompanyDataset } from './lib/processDataset';
import { Navbar } from './components/Navbar';
import { CompanyHeader } from './components/CompanyHeader';
import { ExecutiveSummary } from './components/ExecutiveSummary';
import { FinancialSection } from './components/FinancialSection';
import { TimelineSection } from './components/TimelineSection';
import { LeadershipSection } from './components/LeadershipSection';
import { FundingLoansSection } from './components/FundingLoansSection';
import { DataQualitySection } from './components/DataQualitySection';
import { FilingsTableSection } from './components/FilingsTableSection';
import { DatasetModal } from './components/DatasetModal';
import { EmptyState } from './components/EmptyState';

export default function App() {
  const [customData, setCustomData] = useState<{ data: unknown; text: string } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const defaultJsonText = useMemo(() => JSON.stringify(defaultFilings, null, 2), []);

  const dataset = useMemo(
    () => processCompanyDataset(customData ? customData.data : defaultFilings),
    [customData],
  );

  const handleApply = (data: unknown, rawText: string) => {
    setCustomData({ data, text: rawText });
  };

  const handleReset = () => {
    setCustomData(null);
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#0F1B2D]">
      <Navbar
        companyName={dataset.profile.companyName}
        highSeverityCount={dataset.metrics.highSeverityIssues}
        isCustomDataset={customData !== null}
        onOpenDatasetModal={() => setModalOpen(true)}
      />

      <main>
        {!dataset.isValid ? (
          <EmptyState
            variant="error"
            title="Unable to process filing dataset"
            description={dataset.parseError ?? 'The supplied JSON could not be validated.'}
            onInspect={() => setModalOpen(true)}
            onReset={customData ? handleReset : undefined}
          />
        ) : dataset.uniqueFilings.length === 0 && dataset.malformedRecords.length === 0 ? (
          <>
            <CompanyHeader profile={dataset.profile} metrics={dataset.metrics} />
            <EmptyState
              variant="empty"
              title="No filing records found"
              description={`The dataset for ${dataset.profile.companyName ?? 'this company'} contains an empty filings array. Upload or paste a populated JSON file to generate the company story.`}
              onInspect={() => setModalOpen(true)}
              onReset={customData ? handleReset : undefined}
            />
          </>
        ) : (
          <>
            <CompanyHeader profile={dataset.profile} metrics={dataset.metrics} />
            <ExecutiveSummary metrics={dataset.metrics} />
            <FinancialSection
              series={dataset.financialSeries}
              missingYears={dataset.metrics.missingFinancialYears}
            />
            <TimelineSection events={dataset.timeline} />
            <LeadershipSection
              directors={dataset.directors}
              directorEvents={dataset.directorEvents}
              shareholders={dataset.shareholders}
            />
            <FundingLoansSection
              equityEvents={dataset.equityEvents}
              loans={dataset.loans}
              totalEquityRecordedInr={dataset.totalEquityRecordedInr}
              totalLoansRegisteredInr={dataset.totalLoansRegisteredInr}
            />
            <DataQualitySection issues={dataset.issues} />
            <FilingsTableSection
              uniqueFilings={dataset.uniqueFilings}
              duplicateGroups={dataset.duplicateGroups}
              issues={dataset.issues}
            />
          </>
        )}
      </main>

      <footer className="border-t border-[#E4E0D6] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 py-6 text-[12px] text-[#697383] sm:flex-row sm:items-center sm:px-6">
          <p>
            <strong className="font-semibold text-[#0F1B2D]">FileSure Company Story</strong> — Local client-side processing; no backend or external API calls.
          </p>
          <p>
            {dataset.profile.sourceNote ?? 'All metrics trace directly to the supplied filings JSON.'}
          </p>
        </div>
      </footer>

      <DatasetModal
        key={modalOpen ? (customData?.text ?? defaultJsonText) : 'closed'}
        open={modalOpen}
        initialJsonString={customData ? customData.text : defaultJsonText}
        isCustomDataset={customData !== null}
        onClose={() => setModalOpen(false)}
        onApplyDataset={handleApply}
        onResetDefault={handleReset}
      />
    </div>
  );
}
