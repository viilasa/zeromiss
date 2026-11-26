import { readFileSync } from 'node:fs';
import type { Lead, Listing, Organization } from '@zeromiss/db';
import { formatListing } from '../leads/listings.ts';

const SYSTEM_TEMPLATE = readFileSync(new URL('./prompts/system.md', import.meta.url), 'utf8');

/** Stable per-org system prompt (cached). Must not contain per-request data. */
export function renderSystemPrompt(org: Pick<Organization, 'name' | 'aiTone'>): string {
  return SYSTEM_TEMPLATE.replaceAll('{{org_name}}', org.name).replaceAll('{{ai_tone}}', org.aiTone);
}

function show<T>(v: T | null | undefined, fmt: (x: T) => string = String): string {
  return v == null ? 'unknown' : fmt(v);
}

/** Volatile context: current time, what we know about the lead, and matching listings. */
export function renderContext(
  org: Pick<Organization, 'timezone'>,
  lead: Lead,
  matches: Listing[],
  now: Date = new Date(),
): string {
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: org.timezone,
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(now);

  const profile = [
    `name: ${show(lead.name)}`,
    `intent: ${show(lead.intent)}`,
    `areas: ${lead.areas.length ? lead.areas.join(', ') : 'unknown'}`,
    `beds: ${show(lead.beds, (b) => (b === 0 ? 'studio' : String(b)))}`,
    `budget_aed: ${show(lead.budgetAed, (b) => b.toLocaleString('en-US'))}`,
    `payment: ${show(lead.payment)}`,
    `timeline: ${show(lead.timeline)}${lead.timelineMonths != null ? ` (~${lead.timelineMonths} months)` : ''}`,
    `wants_viewing: ${lead.wantsViewing ? 'yes' : 'not yet'}`,
    `status: ${lead.status}`,
  ].join('\n');

  const listingsBlock = matches.length
    ? matches.map(formatListing).join('\n')
    : '(none matched yet. Use search_listings once you know what they want)';

  return `# Current context
Local time: ${time} (${org.timezone})

## What we know about this lead
${profile}

## Listings that may match
${listingsBlock}`;
}
