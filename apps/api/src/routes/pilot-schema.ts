import { z } from 'zod';

export const AGENTS_RANGES = ['1-5', '6-15', '16-40', '40+'] as const;
export const LEADS_RANGES = ['<100', '100-300', '300-1000', '1000+'] as const;

/** Strips spaces, dashes, parens; converts 00 prefix and UAE local 05x to E.164. */
export function normalizeWhatsapp(raw: string): string {
  let s = raw.replace(/[\s\-().]/g, '');
  if (s.startsWith('00')) s = `+${s.slice(2)}`;
  else if (/^05\d{8}$/.test(s)) s = `+971${s.slice(1)}`;
  else if (!s.startsWith('+')) s = `+${s}`;
  return s;
}

export const PilotRequestInput = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(100),
  brokerage: z.string().trim().min(2, 'Please enter your brokerage').max(150),
  whatsapp: z
    .string()
    .trim()
    .transform(normalizeWhatsapp)
    .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, 'Enter a valid WhatsApp number with country code')),
  agentsRange: z.enum(AGENTS_RANGES, { message: 'Select how many agents' }),
  leadsRange: z.enum(LEADS_RANGES, { message: 'Select monthly leads' }),
  /** Honeypot: real users never fill this. */
  website: z.string().max(500).optional(),
});

export type PilotRequestInput = z.infer<typeof PilotRequestInput>;
