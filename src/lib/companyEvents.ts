import type {
  DirectorEvent,
  DirectorRecord,
  EquityEvent,
  LoanRecord,
  NormalizedFiling,
  ShareholderPoint,
  TimelineCategory,
  TimelineEvent,
} from '../types/filings';
import { formatInrCompact, formatOriginalAmount, formatDateDisplay } from './formatters';

const MS_PER_DAY = 86_400_000;

export function extractLeadershipAndOwnership(uniqueFilings: NormalizedFiling[]): {
  directors: DirectorRecord[];
  directorEvents: DirectorEvent[];
  shareholders: ShareholderPoint[];
} {
  const directorMap = new Map<string, DirectorRecord>();
  const directorEvents: DirectorEvent[] = [];
  const shareholders: ShareholderPoint[] = [];

  for (const f of uniqueFilings) {
    const formLower = f.form.toLowerCase();

    if (formLower === 'incorporation' && f.directors.length > 0) {
      for (const name of f.directors) {
        directorEvents.push({
          name,
          action: 'initial',
          dateIso: f.filedIso,
          rawDate: f.rawDate,
          filingId: f.id,
        });
        directorMap.set(name, {
          name,
          appointedDateIso: f.filedIso,
          departedDateIso: null,
          appointedFilingId: f.id,
          departedFilingId: null,
          recordStatus: 'no_departure_recorded',
          roleNote: 'Initial director at incorporation',
        });
      }
    }

    if (formLower === 'director joined' && f.personName) {
      directorEvents.push({
        name: f.personName,
        action: 'joined',
        dateIso: f.filedIso,
        rawDate: f.rawDate,
        filingId: f.id,
      });
      const existing = directorMap.get(f.personName);
      if (existing) {
        existing.appointedDateIso = existing.appointedDateIso ?? f.filedIso;
        existing.appointedFilingId = existing.appointedFilingId ?? f.id;
        existing.recordStatus = 'no_departure_recorded';
        existing.roleNote = 'Re-appointed in later filing';
      } else {
        directorMap.set(f.personName, {
          name: f.personName,
          appointedDateIso: f.filedIso,
          departedDateIso: null,
          appointedFilingId: f.id,
          departedFilingId: null,
          recordStatus: 'no_departure_recorded',
          roleNote: 'Appointed via Director joined filing',
        });
      }
    }

    if (formLower === 'director left' && f.personName) {
      directorEvents.push({
        name: f.personName,
        action: 'left',
        dateIso: f.filedIso,
        rawDate: f.rawDate,
        filingId: f.id,
      });
      const existing = directorMap.get(f.personName);
      if (existing) {
        existing.departedDateIso = f.filedIso;
        existing.departedFilingId = f.id;
        existing.recordStatus = 'departure_recorded';
      } else {
        directorMap.set(f.personName, {
          name: f.personName,
          appointedDateIso: null,
          departedDateIso: f.filedIso,
          appointedFilingId: null,
          departedFilingId: f.id,
          recordStatus: 'departure_recorded',
          roleNote: 'Departure recorded (appointment filing absent)',
        });
      }
    }

    if (formLower === 'annual return' && f.shareholders !== null) {
      const prev = shareholders.length > 0 ? shareholders[shareholders.length - 1] : null;
      shareholders.push({
        financialYear: f.financialYear,
        dateIso: f.filedIso,
        shareholders: f.shareholders,
        filingId: f.id,
        deltaFromPrevious: prev ? f.shareholders - prev.shareholders : null,
      });
    }
  }

  return {
    directors: [...directorMap.values()],
    directorEvents,
    shareholders,
  };
}

export function extractFundingAndLoans(uniqueFilings: NormalizedFiling[]): {
  equityEvents: EquityEvent[];
  loans: LoanRecord[];
  totalEquityRecordedInr: number | null;
  totalLoansRegisteredInr: number | null;
} {
  const equityEvents: EquityEvent[] = [];
  const loanRegMap = new Map<string, NormalizedFiling[]>();
  const loanRepayMap = new Map<string, NormalizedFiling[]>();

  for (const f of uniqueFilings) {
    const formLower = f.form.toLowerCase();

    if (formLower === 'incorporation' && f.capitalInr !== null) {
      equityEvents.push({
        filingId: f.id,
        dateIso: f.filedIso,
        type: 'initial_capital',
        amountInr: f.capitalInr,
        shares: null,
        impliedPricePerShare: null,
        label: 'Initial share capital at incorporation',
      });
    }

    if (formLower === 'share allotment') {
      const implied =
        f.raisedInr !== null && f.shares !== null && f.shares > 0
          ? Math.round((f.raisedInr / f.shares) * 100) / 100
          : null;
      equityEvents.push({
        filingId: f.id,
        dateIso: f.filedIso,
        type: 'share_allotment',
        amountInr: f.raisedInr,
        shares: f.shares,
        impliedPricePerShare: implied,
        label: 'Equity share allotment',
      });
    }

    if (formLower === 'loan registered') {
      const key = `${(f.lender ?? 'Unknown lender').toLowerCase()}::${f.amountInr ?? 'unknown'}`;
      const list = loanRegMap.get(key) ?? [];
      list.push(f);
      loanRegMap.set(key, list);
    }

    if (formLower === 'loan repaid') {
      const key = `${(f.lender ?? 'Unknown lender').toLowerCase()}::${f.amountInr ?? 'unknown'}`;
      const list = loanRepayMap.get(key) ?? [];
      list.push(f);
      loanRepayMap.set(key, list);
    }
  }

  const allKeys = new Set([...loanRegMap.keys(), ...loanRepayMap.keys()]);
  const loans: LoanRecord[] = [];

  for (const key of allKeys) {
    const regs = loanRegMap.get(key) ?? [];
    const repays = loanRepayMap.get(key) ?? [];
    const maxLen = Math.max(regs.length, repays.length);

    for (let i = 0; i < maxLen; i++) {
      const reg = regs[i] ?? null;
      const repay = repays[i] ?? null;
      const daysBetween =
        reg?.filedTimestamp !== null &&
        reg?.filedTimestamp !== undefined &&
        repay?.filedTimestamp !== null &&
        repay?.filedTimestamp !== undefined
          ? Math.round((repay.filedTimestamp - reg.filedTimestamp) / MS_PER_DAY)
          : null;

      loans.push({
        lender: reg?.lender ?? repay?.lender ?? 'Unknown lender',
        amountInr: reg?.amountInr ?? repay?.amountInr ?? null,
        registeredFilingId: reg?.id ?? null,
        registeredDateIso: reg?.filedIso ?? null,
        repaidFilingId: repay?.id ?? null,
        repaidDateIso: repay?.filedIso ?? null,
        daysBetweenRegAndRepay: daysBetween,
        hasChronologyAnomaly: daysBetween !== null && daysBetween < 0,
      });
    }
  }

  const totalEquity = equityEvents.reduce<number>((sum, e) => sum + (e.amountInr ?? 0), 0);
  const totalLoans = loans.reduce<number>((sum, l) => sum + (l.registeredFilingId ? (l.amountInr ?? 0) : 0), 0);

  return {
    equityEvents,
    loans,
    totalEquityRecordedInr: equityEvents.some((e) => e.amountInr !== null) ? totalEquity : null,
    totalLoansRegisteredInr: loans.some((l) => l.registeredFilingId && l.amountInr !== null) ? totalLoans : null,
  };
}

export function buildTimeline(uniqueFilings: NormalizedFiling[], loans: LoanRecord[]): TimelineEvent[] {
  const anomalyLoanFilingIds = new Set<string>();
  const loanWarningByFilingId = new Map<string, string>();

  for (const loan of loans) {
    if (loan.hasChronologyAnomaly && loan.registeredDateIso && loan.repaidDateIso) {
      const msg = `Chronology conflict: repayment (${formatDateDisplay(loan.repaidDateIso)}) predates registration (${formatDateDisplay(loan.registeredDateIso)}) by ${Math.abs(loan.daysBetweenRegAndRepay ?? 0)} days.`;
      if (loan.registeredFilingId) {
        anomalyLoanFilingIds.add(loan.registeredFilingId);
        loanWarningByFilingId.set(loan.registeredFilingId, msg);
      }
      if (loan.repaidFilingId) {
        anomalyLoanFilingIds.add(loan.repaidFilingId);
        loanWarningByFilingId.set(loan.repaidFilingId, msg);
      }
    }
  }

  return uniqueFilings.map((f): TimelineEvent => {
    const formLower = f.form.toLowerCase();
    let category: TimelineCategory = 'other';
    let title = f.form;
    let description = `Filing ${f.id} submitted.`;
    let highlightMetric: string | undefined;
    let warningText: string | undefined;

    if (formLower === 'incorporation') {
      category = 'incorporation';
      title = 'Company incorporated';
      const dirs = f.directors.length > 0 ? f.directors.join(' and ') : 'unspecified directors';
      description = `Registered with initial directors ${dirs}${f.capitalInr !== null ? ` and initial share capital of ${formatInrCompact(f.capitalInr)}` : ''}.`;
      highlightMetric = f.capitalInr !== null ? formatInrCompact(f.capitalInr) : undefined;
    } else if (formLower === 'accounts') {
      category = 'accounts';
      title = f.isRevised
        ? `Revised accounts filed (FY ${f.financialYear ?? '—'})`
        : `Accounts filed (FY ${f.financialYear ?? '—'})`;
      const revStr = f.revenueInr !== null ? formatInrCompact(f.revenueInr) : formatOriginalAmount(f.rawRevenue, f.originalUnit);
      const profStr = f.profitInr !== null ? formatInrCompact(f.profitInr) : formatOriginalAmount(f.rawProfit, f.originalUnit);
      description = `Reported revenue ${revStr} and ${f.profitInr !== null && f.profitInr < 0 ? 'net loss' : 'net profit'} ${profStr} (originally in ${f.originalUnit ?? 'unspecified units'}).`;
      highlightMetric = revStr;
      if (f.supersededById) {
        warningText = `Superseded by revised filing ${f.supersededById} in primary financials.`;
      } else if (f.isRevised) {
        warningText = 'Explicitly marked Revised; used for primary financial trend.';
      }
    } else if (formLower === 'annual return') {
      category = 'annual_return';
      title = `Annual return filed (FY ${f.financialYear ?? '—'})`;
      description =
        f.shareholders !== null
          ? `Reported ${f.shareholders} shareholder${f.shareholders === 1 ? '' : 's'} at filing.`
          : 'Annual return recorded without shareholder count.';
      highlightMetric = f.shareholders !== null ? `${f.shareholders} shareholders` : undefined;
    } else if (formLower === 'share allotment') {
      category = 'equity';
      title = 'Share allotment (equity raised)';
      description = `Allotted ${f.shares !== null ? f.shares.toLocaleString('en-IN') : 'unspecified'} shares${f.raisedInr !== null ? `, raising ${formatInrCompact(f.raisedInr)}` : ''}.`;
      highlightMetric = f.raisedInr !== null ? formatInrCompact(f.raisedInr) : undefined;
    } else if (formLower === 'loan registered') {
      category = 'loan';
      title = `Loan registered — ${f.lender ?? 'Lender'}`;
      description = `Registered secured/reported debt facility of ${formatInrCompact(f.amountInr)} with ${f.lender ?? 'unspecified lender'}.`;
      highlightMetric = f.amountInr !== null ? formatInrCompact(f.amountInr) : undefined;
      warningText = loanWarningByFilingId.get(f.id);
    } else if (formLower === 'loan repaid') {
      category = 'loan';
      title = `Loan repaid — ${f.lender ?? 'Lender'}`;
      description = `Recorded repayment of ${formatInrCompact(f.amountInr)} to ${f.lender ?? 'unspecified lender'}.`;
      highlightMetric = f.amountInr !== null ? formatInrCompact(f.amountInr) : undefined;
      warningText = loanWarningByFilingId.get(f.id);
    } else if (formLower === 'director joined') {
      category = 'leadership';
      title = `${f.personName ?? 'Director'} joined the board`;
      description = `Appointment filing recorded for ${f.personName ?? 'unspecified individual'}.`;
    } else if (formLower === 'director left') {
      category = 'leadership';
      title = `${f.personName ?? 'Director'} left the board`;
      description = `Departure filing recorded for ${f.personName ?? 'unspecified individual'}.`;
    }

    return {
      id: `${f.id}-${f.rawIndex}`,
      filingId: f.id,
      dateIso: f.filedIso,
      rawDate: f.rawDate,
      title,
      description,
      category,
      form: f.form,
      financialYear: f.financialYear,
      isRevised: f.isRevised,
      isSuperseded: f.supersededById !== null,
      hasWarning: anomalyLoanFilingIds.has(f.id) || f.dateFormat === 'dmy' || f.dateFormat === 'invalid' || f.supersededById !== null,
      highlightMetric,
      warningText: warningText ?? (f.dateFormat === 'dmy' ? `Original date used DD/MM/YYYY format (${f.rawDate}).` : undefined),
    };
  });
}
