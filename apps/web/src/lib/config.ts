/** Marketing constants: edit here, not in components. */

export const USD_TO_AED = 3.6725;

/** Update manually as founding brokerages sign up. */
export const FOUNDING_SPOTS_TOTAL = 12;
export const FOUNDING_SPOTS_LEFT = 12;

export const AGENTS_RANGES = ['1-5', '6-15', '16-40', '40+'] as const;
export const LEADS_RANGES = ['<100', '100-300', '300-1000', '1000+'] as const;

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8787').replace(/\/$/, '');

export const formatAed = (n: number) => `AED ${Math.round(n).toLocaleString('en-US')}`;

/** Contact address shown on legal pages. Set VITE_SUPPORT_EMAIL (use an address on your own domain). */
export const SUPPORT_EMAIL =
  (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined) || 'support@[your-domain]';
export const COMPANY = 'viilasa';
export const LEGAL_UPDATED = '24 November 2026';
