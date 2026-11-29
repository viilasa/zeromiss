import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// ─── Enums ──────────────────────────────────────────────────────

export const planEnum = pgEnum('plan', ['pilot', 'starter', 'growth', 'brokerage']);
export const memberRoleEnum = pgEnum('member_role', ['owner', 'admin']);
/** not_connected → requested (manual setup queued) → connected (phone_number_id + token stored). */
export const waStatusEnum = pgEnum('wa_status', ['not_connected', 'requested', 'connected']);
export const listingPurposeEnum = pgEnum('listing_purpose', ['sale', 'rent']);
export const leadStatusEnum = pgEnum('lead_status', [
  'new',
  'qualifying',
  'hot',
  'warm',
  'cold',
  'handed_off',
  'closed',
]);
export const leadIntentEnum = pgEnum('lead_intent', ['buy', 'rent']);
export const paymentEnum = pgEnum('payment', ['cash', 'mortgage']);
export const languageEnum = pgEnum('language', ['en', 'ar']);
export const messageDirectionEnum = pgEnum('message_direction', ['in', 'out']);
export const messageSenderEnum = pgEnum('message_sender', ['lead', 'ai', 'agent']);
export const viewingStatusEnum = pgEnum('viewing_status', [
  'requested',
  'confirmed',
  'completed',
  'cancelled',
  'no_show',
]);
export const followupStatusEnum = pgEnum('followup_status', [
  'pending',
  'sent',
  'cancelled',
  'failed',
]);

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

// ─── Tables ─────────────────────────────────────────────────────
// RLS is enabled on every table with NO policies: Supabase's public REST API (anon/publishable key)
// gets zero access. Our server connects as `postgres`, which bypasses RLS.

export const organizations = pgTable('organizations', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  plan: planEnum('plan').notNull().default('pilot'),
  waPhoneNumberId: text('wa_phone_number_id').unique(),
  /** AES-256-GCM ciphertext (see ENCRYPTION_KEY). Never store plaintext. */
  waAccessToken: text('wa_access_token'),
  timezone: text('timezone').notNull().default('Asia/Dubai'),
  defaultLanguage: languageEnum('default_language').notNull().default('en'),
  aiTone: text('ai_tone').notNull().default('friendly, professional, concise'),
  waStatus: waStatusEnum('wa_status').notNull().default('not_connected'),
  waDisplayPhone: text('wa_display_phone'),
  waWabaId: text('wa_waba_id'),
  /** Number the brokerage asked us to connect (manual onboarding until Embedded Signup). */
  waRequestedNumber: text('wa_requested_number'),
  /** Encrypted two-step verification PIN we set when registering the number (Embedded Signup). */
  waTwoStepPin: text('wa_two_step_pin'),
  onboardingCompletedAt: timestamp('onboarding_completed_at', { withTimezone: true }),
  trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
  createdAt: createdAt(),
}).enableRLS();

/** Links a Supabase Auth user (auth.users.id) to an organization. */
export const orgMembers = pgTable(
  'org_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull(),
    email: text('email'),
    role: memberRoleEnum('role').notNull().default('owner'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('org_members_org_user_uq').on(t.orgId, t.userId),
    index('org_members_user_idx').on(t.userId),
  ],
).enableRLS();

/** weekly_availability shape: { mon: [["09:00","18:00"]], tue: [...], ... } in org timezone. */
export type WeeklyAvailability = Partial<
  Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', [string, string][]>
>;

export const agents = pgTable(
  'agents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    whatsappNumber: text('whatsapp_number').notNull(),
    areas: text('areas')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    weeklyAvailability: jsonb('weekly_availability')
      .$type<WeeklyAvailability>()
      .notNull()
      .default({}),
    active: boolean('active').notNull().default(true),
  },
  (t) => [index('agents_org_id_idx').on(t.orgId)],
).enableRLS();

export const listings = pgTable(
  'listings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    ref: text('ref').notNull(),
    title: text('title').notNull(),
    purpose: listingPurposeEnum('purpose').notNull(),
    area: text('area').notNull(),
    propertyType: text('property_type').notNull(),
    /** 0 = studio */
    beds: smallint('beds').notNull(),
    priceAed: bigint('price_aed', { mode: 'number' }).notNull(),
    url: text('url'),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    active: boolean('active').notNull().default(true),
  },
  (t) => [
    uniqueIndex('listings_org_ref_uq').on(t.orgId, t.ref),
    index('listings_search_idx').on(t.orgId, t.active, t.purpose, t.area, t.beds),
  ],
).enableRLS();

export const leads = pgTable(
  'leads',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    /** WhatsApp ID (phone number without +) */
    waId: text('wa_id').notNull(),
    name: text('name'),
    source: text('source'),
    status: leadStatusEnum('status').notNull().default('new'),
    intent: leadIntentEnum('intent'),
    budgetAed: bigint('budget_aed', { mode: 'number' }),
    payment: paymentEnum('payment'),
    areas: text('areas')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    beds: smallint('beds'),
    timeline: text('timeline'),
    /** Normalized timeline in months (0 = immediately). Used for the hot-lead rule. */
    timelineMonths: smallint('timeline_months'),
    wantsViewing: boolean('wants_viewing').notNull().default(false),
    /** One-line summary written by the AI at handoff time. */
    handoffSummary: text('handoff_summary'),
    handoffReason: text('handoff_reason'),
    handedOffAt: timestamp('handed_off_at', { withTimezone: true }),
    language: languageEnum('language'),
    assignedAgentId: uuid('assigned_agent_id').references(() => agents.id, {
      onDelete: 'set null',
    }),
    lastInboundAt: timestamp('last_inbound_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('leads_org_wa_id_uq').on(t.orgId, t.waId),
    index('leads_org_status_idx').on(t.orgId, t.status),
    index('leads_assigned_agent_idx').on(t.assignedAgentId),
  ],
).enableRLS();

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    leadId: uuid('lead_id')
      .notNull()
      .references(() => leads.id, { onDelete: 'cascade' }),
    direction: messageDirectionEnum('direction').notNull(),
    body: text('body').notNull(),
    /** Unique → inbound dedupe key. Null until an outbound send is acknowledged. */
    waMessageId: text('wa_message_id').unique(),
    sender: messageSenderEnum('sender').notNull(),
    /** How many times the AI tried to answer this inbound message (Cloudflare retry sweep caps it). */
    aiAttempts: smallint('ai_attempts').notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index('messages_lead_created_idx').on(t.leadId, t.createdAt)],
).enableRLS();

export const viewings = pgTable(
  'viewings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    leadId: uuid('lead_id')
      .notNull()
      .references(() => leads.id, { onDelete: 'cascade' }),
    agentId: uuid('agent_id').references(() => agents.id, { onDelete: 'set null' }),
    listingId: uuid('listing_id').references(() => listings.id, { onDelete: 'set null' }),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    status: viewingStatusEnum('status').notNull().default('requested'),
  },
  (t) => [
    index('viewings_agent_starts_idx').on(t.agentId, t.startsAt),
    index('viewings_lead_idx').on(t.leadId),
  ],
).enableRLS();

export const followups = pgTable(
  'followups',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    leadId: uuid('lead_id')
      .notNull()
      .references(() => leads.id, { onDelete: 'cascade' }),
    step: integer('step').notNull(),
    dueAt: timestamp('due_at', { withTimezone: true }).notNull(),
    status: followupStatusEnum('status').notNull().default('pending'),
  },
  (t) => [
    index('followups_due_idx').on(t.status, t.dueAt),
    index('followups_lead_idx').on(t.leadId),
  ],
).enableRLS();

export const webhookEvents = pgTable(
  'webhook_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    payload: jsonb('payload').notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (t) => [
    index('webhook_events_unprocessed_idx')
      .on(t.receivedAt)
      .where(sql`processed_at is null`),
  ],
).enableRLS();

export const pilotRequests = pgTable('pilot_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  brokerage: text('brokerage').notNull(),
  whatsapp: text('whatsapp').notNull(),
  agentsRange: text('agents_range').notNull(),
  leadsRange: text('leads_range').notNull(),
  createdAt: createdAt(),
}).enableRLS();

export type Organization = typeof organizations.$inferSelect;
export type Agent = typeof agents.$inferSelect;
export type Listing = typeof listings.$inferSelect;
export type Lead = typeof leads.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Viewing = typeof viewings.$inferSelect;
export type Followup = typeof followups.$inferSelect;
export type WebhookEvent = typeof webhookEvents.$inferSelect;
export type PilotRequest = typeof pilotRequests.$inferSelect;
export type OrgMember = typeof orgMembers.$inferSelect;
export type NewPilotRequest = typeof pilotRequests.$inferInsert;
