const INR_CRORE = 10_000_000;
const INR_LAKH = 100_000;

export function formatIndianNumber(value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits,
    minimumFractionDigits: maximumFractionDigits > 0 ? Math.min(2, maximumFractionDigits) : 0,
  }).format(value);
}

/**
 * Formats an INR amount using standard Indian crore / lakh notation.
 * Preserves sign cleanly (e.g., -₹3.10 L).
 */
export function formatInrCompact(value: number | null | undefined, options?: { alwaysShowUnit?: boolean }): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'Unavailable';
  }
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';

  if (abs >= INR_CRORE) {
    const cr = abs / INR_CRORE;
    return `${sign}₹${cr.toFixed(cr >= 100 ? 1 : 2)} Cr`;
  }
  if (abs >= INR_LAKH) {
    const lk = abs / INR_LAKH;
    return `${sign}₹${lk.toFixed(lk >= 100 ? 1 : 2)} L`;
  }
  if (abs === 0 && !options?.alwaysShowUnit) {
    return '₹0';
  }
  return `${sign}₹${formatIndianNumber(abs, 0)}`;
}

/** Exact INR string with Indian digit grouping (e.g., ₹1,12,46,000) */
export function formatInrExact(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'Unavailable';
  }
  const sign = value < 0 ? '-' : '';
  return `${sign}₹${formatIndianNumber(Math.abs(value), 0)}`;
}

/** Formats original raw value alongside its reported unit */
export function formatOriginalAmount(value: number | null | undefined, unit: string | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'Unavailable';
  }
  const normalizedUnit = (unit ?? '').trim().toLowerCase();
  if (normalizedUnit === 'rupees' || normalizedUnit === 'inr') {
    return formatInrExact(value);
  }
  if (normalizedUnit === 'lakhs' || normalizedUnit === 'lakh') {
    return `${formatIndianNumber(value, 2)} lakh${Math.abs(value) === 1 ? '' : 's'}`;
  }
  if (normalizedUnit === 'crores' || normalizedUnit === 'crore') {
    return `${formatIndianNumber(value, 2)} crore${Math.abs(value) === 1 ? '' : 's'}`;
  }
  return `${value} ${unit ?? '(no unit)'}`.trim();
}

export function formatPercent(value: number | null | undefined, options?: { signed?: boolean; decimals?: number }): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/A';
  }
  const decimals = options?.decimals ?? 1;
  const abs = Math.abs(value);
  const formatted =
    abs >= 1000
      ? new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(abs)
      : abs.toFixed(decimals);
  const sign = value < 0 ? '-' : options?.signed && value > 0 ? '+' : '';
  return `${sign}${formatted}%`;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDateDisplay(iso: string | null | undefined): string {
  if (!iso) return 'Date unavailable';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return iso;
  return `${day} ${MONTH_NAMES[monthIdx]} ${year}`;
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11) return iso;
  return `${day} ${MONTH_NAMES[monthIdx]} '${year.slice(2)}`;
}

export function formatFyLabel(fy: string | null | undefined): string {
  if (!fy) return '—';
  return `FY ${fy}`;
}

export function inferCompanyType(companyName: string | null | undefined): string | null {
  if (!companyName) return null;
  const lower = companyName.toLowerCase();
  if (lower.includes('private limited') || lower.includes('pvt ltd') || lower.includes('pvt. ltd')) {
    return 'Private Limited Company';
  }
  if (lower.includes('one person company') || lower.includes('opc')) {
    return 'One Person Company (OPC)';
  }
  if (lower.includes('llp') || lower.includes('limited liability partnership')) {
    return 'Limited Liability Partnership';
  }
  if (lower.includes('public limited') || lower.endsWith('limited') || lower.endsWith('ltd.')) {
    return 'Public Limited Company';
  }
  return null;
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? `${count} ${singular}` : `${count} ${plural ?? `${singular}s`}`;
}
