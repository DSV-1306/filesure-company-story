export type KnownUnit = 'rupees' | 'lakhs' | 'crores';

export interface RawDataset {
  note?: string;
  company?: string;
  cin?: string;
  status?: string;
  filings?: unknown[];
}

export interface RawFilingRecord {
  id?: unknown;
  form?: unknown;
  filed?: unknown;
  financial_year?: unknown;
  unit?: unknown;
  revenue?: unknown;
  profit?: unknown;
  note?: unknown;
  directors?: unknown;
  capital_inr?: unknown;
  shareholders?: unknown;
  shares?: unknown;
  raised_inr?: unknown;
  lender?: unknown;
  amount_inr?: unknown;
  name?: unknown;
  [key: string]: unknown;
}

export type DateFormatDetected = 'iso' | 'dmy' | 'invalid' | 'missing';

export interface NormalizedDate {
  raw: string | null;
  iso: string | null; // YYYY-MM-DD
  timestamp: number | null;
  format: DateFormatDetected;
}

export interface NormalizedFiling {
  /** Index inside the original JSON filings array */
  rawIndex: number;
  id: string;
  form: string;
  rawDate: string | null;
  filedIso: string | null;
  filedTimestamp: number | null;
  dateFormat: DateFormatDetected;
  financialYear: string | null;
  note: string | null;
  isRevised: boolean;
  /** True when another record for the same FY is marked revised */
  supersededById: string | null;
  /** Original unit string as reported */
  originalUnit: string | null;
  unitMultiplier: number | null;
  unitSupported: boolean;
  /** Raw financial figures as reported */
  rawRevenue: number | null;
  rawProfit: number | null;
  /** Normalized INR values */
  revenueInr: number | null;
  profitInr: number | null;
  /** Incorporation / governance / funding fields */
  directors: string[];
  capitalInr: number | null;
  shareholders: number | null;
  shares: number | null;
  raisedInr: number | null;
  lender: string | null;
  amountInr: number | null;
  personName: string | null;
  /** Raw object preserved for traceability */
  raw: RawFilingRecord;
  /** Warnings specific to this filing */
  warnings: string[];
  /** Status tags for UI table display */
  issueIds: string[];
}

export interface DuplicateGroup {
  id: string;
  keptFiling: NormalizedFiling;
  duplicateFilings: NormalizedFiling[];
  contentIdenticalAfterNormalization: boolean;
  rawDateDiffers: boolean;
}

export interface MalformedRecord {
  rawIndex: number;
  reason: string;
  rawValue: unknown;
}

export interface FinancialYearPoint {
  financialYear: string;
  sortYear: number;
  hasData: boolean;
  filingId: string | null;
  filedIso: string | null;
  rawDate: string | null;
  isRevised: boolean;
  /** Normalized values in INR (null for missing years) */
  revenueInr: number | null;
  profitInr: number | null;
  /** Normalized values in Crores for chart scaling (null for missing years) */
  revenueCrores: number | null;
  profitCrores: number | null;
  /** Original reported figures for tooltip traceability */
  rawRevenue: number | null;
  rawProfit: number | null;
  originalUnit: string | null;
  /** Calculated metrics */
  profitMarginPct: number | null;
  yoyRevenueChangePct: number | null;
  yoyRevenuePreviousFy: string | null;
  isLoss: boolean;
  isUnusualMovement: boolean;
  /** Preserved superseded filing if FY was revised */
  supersededFiling: {
    id: string;
    filedIso: string | null;
    rawRevenue: number | null;
    rawProfit: number | null;
    originalUnit: string | null;
    revenueInr: number | null;
    profitInr: number | null;
  } | null;
}

export type DataQualitySeverity = 'high' | 'medium' | 'info';

export type DataQualityCategory =
  | 'Duplicate'
  | 'Date inconsistency'
  | 'Unit normalization'
  | 'Revised filing'
  | 'Missing financial information'
  | 'Chronological inconsistency'
  | 'Unusual financial movement'
  | 'Data validation';

export interface DataQualityTrace {
  filingId: string;
  originalValue?: string;
  originalUnit?: string;
  normalizedValue?: string;
  rule: string;
  reason: string;
}

export interface DataQualityIssue {
  id: string;
  category: DataQualityCategory;
  severity: DataQualitySeverity;
  title: string;
  filingIds: string[];
  financialYear: string | null;
  unresolved: boolean;
  originalSays: string;
  whatIsWrong: string;
  whyItMatters: string;
  whatAppDid: string;
  statusLabel: string;
  trace?: DataQualityTrace[];
}

export type TimelineCategory =
  | 'incorporation'
  | 'accounts'
  | 'annual_return'
  | 'equity'
  | 'loan'
  | 'leadership'
  | 'other';

export interface TimelineEvent {
  id: string;
  filingId: string;
  dateIso: string | null;
  rawDate: string | null;
  title: string;
  description: string;
  category: TimelineCategory;
  form: string;
  financialYear: string | null;
  isRevised: boolean;
  isSuperseded: boolean;
  hasWarning: boolean;
  highlightMetric?: string;
  warningText?: string;
}

export interface DirectorEvent {
  name: string;
  action: 'initial' | 'joined' | 'left';
  dateIso: string | null;
  rawDate: string | null;
  filingId: string;
}

export interface DirectorRecord {
  name: string;
  appointedDateIso: string | null;
  departedDateIso: string | null;
  appointedFilingId: string | null;
  departedFilingId: string | null;
  /** We avoid assuming active status indefinitely; label accurately based on available filings */
  recordStatus: 'no_departure_recorded' | 'departure_recorded';
  roleNote: string;
}

export interface ShareholderPoint {
  financialYear: string | null;
  dateIso: string | null;
  shareholders: number;
  filingId: string;
  deltaFromPrevious: number | null;
}

export interface EquityEvent {
  filingId: string;
  dateIso: string | null;
  type: 'initial_capital' | 'share_allotment';
  amountInr: number | null;
  shares: number | null;
  impliedPricePerShare: number | null;
  label: string;
}

export interface LoanRecord {
  lender: string;
  amountInr: number | null;
  registeredFilingId: string | null;
  registeredDateIso: string | null;
  repaidFilingId: string | null;
  repaidDateIso: string | null;
  daysBetweenRegAndRepay: number | null;
  hasChronologyAnomaly: boolean;
}

export interface ExecutiveMetrics {
  latestFy: FinancialYearPoint | null;
  previousFy: FinancialYearPoint | null;
  latestRevenueInr: number | null;
  latestProfitInr: number | null;
  latestMarginPct: number | null;
  yoyRevenueChangePct: number | null;
  yoyRevenueIsGapComparison: boolean;
  rawFilingCount: number;
  uniqueFilingCount: number;
  duplicateCount: number;
  financialYearsWithAccounts: number;
  missingFinancialYears: string[];
  firstFilingDateIso: string | null;
  latestFilingDateIso: string | null;
  incorporationDateIso: string | null;
  companyType: string | null;
  totalIssues: number;
  highSeverityIssues: number;
  unresolvedIssues: number;
  dataQualityScoreNote: string;
}

export interface CompanyProfile {
  companyName: string | null;
  cin: string | null;
  status: string | null;
  sourceNote: string | null;
  companyType: string | null;
  incorporationDateIso: string | null;
  incorporationFilingId: string | null;
  initialCapitalInr: number | null;
  summaryParagraph: string;
  atAGlanceBullets: string[];
}

export interface ProcessedDataset {
  isValid: boolean;
  parseError: string | null;
  profile: CompanyProfile;
  metrics: ExecutiveMetrics;
  rawFilingCount: number;
  uniqueFilings: NormalizedFiling[];
  allNormalizedFilings: NormalizedFiling[];
  duplicateGroups: DuplicateGroup[];
  malformedRecords: MalformedRecord[];
  financialSeries: FinancialYearPoint[];
  /** Includes superseded filings for traceability */
  accountFilingsAll: NormalizedFiling[];
  timeline: TimelineEvent[];
  directors: DirectorRecord[];
  directorEvents: DirectorEvent[];
  shareholders: ShareholderPoint[];
  equityEvents: EquityEvent[];
  loans: LoanRecord[];
  totalEquityRecordedInr: number | null;
  totalLoansRegisteredInr: number | null;
  issues: DataQualityIssue[];
  wasSourceUnsorted: boolean;
}
