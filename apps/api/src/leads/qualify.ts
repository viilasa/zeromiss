import { z } from 'zod';
import type { Lead } from '@zeromiss/db';

/** Input of the update_lead tool. Every field optional: Claude sends only what it learned. */
export const LeadUpdate = z
  .object({
    name: z.string().trim().min(1).max(80),
    intent: z.enum(['buy', 'rent']),
    budget_aed: z.number().int().positive().max(1_000_000_000),
    payment: z.enum(['cash', 'mortgage']),
    areas: z.array(z.string().trim().min(1).max(60)).max(5),
    beds: z.number().int().min(0).max(10),
    timeline: z.string().trim().min(1).max(100),
    timeline_months: z.number().int().min(0).max(120),
    wants_viewing: z.boolean(),
    language: z.enum(['en', 'ar']),
  })
  .partial()
  .strict();
export type LeadUpdate = z.infer<typeof LeadUpdate>;

export type LeadPatch = Partial<
  Pick<
    Lead,
    | 'name'
    | 'intent'
    | 'budgetAed'
    | 'payment'
    | 'areas'
    | 'beds'
    | 'timeline'
    | 'timelineMonths'
    | 'wantsViewing'
    | 'language'
    | 'status'
  >
>;

export function toLeadPatch(u: LeadUpdate): LeadPatch {
  const p: LeadPatch = {};
  if (u.name !== undefined) p.name = u.name;
  if (u.intent !== undefined) p.intent = u.intent;
  if (u.budget_aed !== undefined) p.budgetAed = u.budget_aed;
  if (u.payment !== undefined) p.payment = u.payment;
  if (u.areas !== undefined) p.areas = u.areas;
  if (u.beds !== undefined) p.beds = u.beds;
  if (u.timeline !== undefined) p.timeline = u.timeline;
  if (u.timeline_months !== undefined) p.timelineMonths = u.timeline_months;
  if (u.wants_viewing !== undefined) p.wantsViewing = u.wants_viewing;
  if (u.language !== undefined) p.language = u.language;
  return p;
}

type HotFields = Pick<Lead, 'budgetAed' | 'timelineMonths' | 'wantsViewing'>;

/** Hot = budget known + timeline within 3 months + wants a viewing (CLAUDE.md). */
export function isHot(l: HotFields): boolean {
  return l.budgetAed != null && l.timelineMonths != null && l.timelineMonths <= 3 && l.wantsViewing;
}

type StatusFields = HotFields &
  Pick<Lead, 'status' | 'intent' | 'areas' | 'beds' | 'payment' | 'timeline'>;

/** Status after an update. Terminal states (handed_off, closed) are never changed here. */
export function nextStatus(l: StatusFields): Lead['status'] {
  if (l.status === 'handed_off' || l.status === 'closed') return l.status;
  if (isHot(l)) return 'hot';
  const known =
    l.intent != null ||
    l.budgetAed != null ||
    l.areas.length > 0 ||
    l.beds != null ||
    l.payment != null ||
    l.timeline != null;
  return known ? 'qualifying' : l.status === 'new' ? 'new' : l.status;
}

export function formatAedShort(n: number): string {
  if (n >= 1_000_000) return `AED ${+(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `AED ${Math.round(n / 1_000)}K`;
  return `AED ${n}`;
}

/** Deterministic one-liner used when the model didn't write one (safety net). */
export function fallbackSummary(
  l: Pick<
    Lead,
    'intent' | 'beds' | 'areas' | 'budgetAed' | 'payment' | 'timeline' | 'wantsViewing'
  >,
): string {
  const parts: string[] = [];
  const what = [
    l.intent ? (l.intent === 'buy' ? 'Buy' : 'Rent') : null,
    l.beds != null ? (l.beds === 0 ? 'studio' : `${l.beds}BR`) : null,
    l.areas.length ? l.areas.join('/') : null,
  ]
    .filter(Boolean)
    .join(' ');
  if (what) parts.push(what);
  if (l.budgetAed != null)
    parts.push(`${formatAedShort(l.budgetAed)}${l.payment ? ` ${l.payment}` : ''}`);
  else if (l.payment) parts.push(l.payment);
  if (l.timeline) parts.push(l.timeline);
  if (l.wantsViewing) parts.push('wants viewing');
  return parts.join(' · ') || 'New WhatsApp lead';
}
