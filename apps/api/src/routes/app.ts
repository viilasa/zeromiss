import { randomUUID } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import {
  agents,
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  leads,
  listings,
  messages,
  ne,
  orgMembers,
  organizations,
  type Db,
  type Organization,
} from '@zeromiss/db';
import { requireUser, type AuthEnv, type VerifyToken } from '../auth.ts';
import { SANDBOX_SOURCE } from '../constants.ts';
import type { Logger } from '../logger.ts';
import type { Enqueue } from '../queue.ts';
import { parseListingsCsv } from '../seed/csv.ts';
import { encrypt } from '../lib/crypto.ts';
import {
  completeEmbeddedSignup,
  EmbeddedSignupInput,
  MetaOnboardingError,
  type OnboardingConfig,
} from '../whatsapp/onboarding.ts';
import { normalizeWhatsapp } from './pilot-schema.ts';

export interface AppRouteDeps {
  db: Db;
  verify: VerifyToken;
  enqueue: Enqueue;
  logger: Logger;
  /** Meta Embedded Signup; omit when META_APP_ID / WA_APP_SECRET / ENCRYPTION_KEY aren't set. */
  embeddedSignup?: OnboardingConfig & { encryptionKey: Buffer };
}

const TRIAL_DAYS = 14;

const E164 = z
  .string()
  .trim()
  .transform(normalizeWhatsapp)
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, 'Enter a valid WhatsApp number with country code'));

const OrgInput = z.object({
  name: z.string().trim().min(2, 'Enter your brokerage name').max(120),
  timezone: z.string().trim().min(1).max(60).default('Asia/Dubai'),
  defaultLanguage: z.enum(['en', 'ar']).default('en'),
  aiTone: z.string().trim().min(3).max(200).default('friendly, professional, concise'),
});

const Day = z.array(
  z.tuple([z.string().regex(/^\d{2}:\d{2}$/), z.string().regex(/^\d{2}:\d{2}$/)]),
);
const AgentInput = z.object({
  name: z.string().trim().min(2, 'Enter the agent name').max(80),
  whatsappNumber: E164,
  areas: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  weeklyAvailability: z
    .object({ mon: Day, tue: Day, wed: Day, thu: Day, fri: Day, sat: Day, sun: Day })
    .partial()
    .default({}),
  active: z.boolean().default(true),
});

const ListingInput = z.object({
  ref: z.string().trim().min(1).max(40),
  title: z.string().trim().min(2).max(200),
  purpose: z.enum(['sale', 'rent']),
  area: z.string().trim().min(1).max(80),
  propertyType: z.string().trim().min(1).max(40),
  beds: z.number().int().min(0).max(20),
  priceAed: z.number().int().positive(),
  url: z.string().url().nullable().default(null),
  details: z.record(z.string(), z.string()).default({}),
});

type Ctx = Context<AuthEnv>;

function fieldErrors(err: z.ZodError) {
  return { error: 'Validation failed', fields: err.flatten().fieldErrors };
}

/** Public shape of an organization: never expose the (encrypted) access token. */
function publicOrg(o: Organization) {
  return {
    id: o.id,
    name: o.name,
    plan: o.plan,
    timezone: o.timezone,
    defaultLanguage: o.defaultLanguage,
    aiTone: o.aiTone,
    waStatus: o.waStatus,
    waDisplayPhone: o.waDisplayPhone,
    waRequestedNumber: o.waRequestedNumber,
    onboardingCompletedAt: o.onboardingCompletedAt,
    trialEndsAt: o.trialEndsAt,
    createdAt: o.createdAt,
  };
}

export function appRoutes({ db, verify, enqueue, logger, embeddedSignup }: AppRouteDeps) {
  const r = new Hono<AuthEnv>();
  r.use('*', requireUser(verify));

  async function orgFor(c: Ctx): Promise<Organization | null> {
    const [row] = await db
      .select({ org: organizations })
      .from(orgMembers)
      .innerJoin(organizations, eq(orgMembers.orgId, organizations.id))
      .where(eq(orgMembers.userId, c.get('user').id))
      .orderBy(asc(orgMembers.createdAt))
      .limit(1);
    return row?.org ?? null;
  }

  const noOrg = (c: Ctx) => c.json({ error: 'Create your brokerage first' }, 409);

  // ─── Account & organization ───────────────────────────────────

  r.get('/me', async (c) => {
    const org = await orgFor(c);
    return c.json({ user: c.get('user'), org: org ? publicOrg(org) : null });
  });

  r.post('/org', async (c) => {
    if (await orgFor(c)) return c.json({ error: 'You already have a brokerage' }, 409);
    const parsed = OrgInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json(fieldErrors(parsed.error), 400);
    const user = c.get('user');
    const org = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(organizations)
        .values({
          ...parsed.data,
          plan: 'pilot',
          trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
        })
        .returning();
      if (!created) throw new Error('org insert failed');
      await tx
        .insert(orgMembers)
        .values({ orgId: created.id, userId: user.id, email: user.email, role: 'owner' });
      return created;
    });
    logger.info({ orgId: org.id, userId: user.id }, 'organization created');
    return c.json({ org: publicOrg(org) }, 201);
  });

  r.patch('/org', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const parsed = OrgInput.partial().safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json(fieldErrors(parsed.error), 400);
    const [updated] = await db
      .update(organizations)
      .set(parsed.data)
      .where(eq(organizations.id, org.id))
      .returning();
    return c.json({ org: updated ? publicOrg(updated) : null });
  });

  /** Manual WhatsApp onboarding until Meta Embedded Signup is approved. */
  r.post('/org/whatsapp/request', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const parsed = z.object({ number: E164 }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json(fieldErrors(parsed.error), 400);
    if (org.waStatus === 'connected')
      return c.json({ error: 'WhatsApp is already connected' }, 409);
    const [updated] = await db
      .update(organizations)
      .set({ waStatus: 'requested', waRequestedNumber: parsed.data.number })
      .where(eq(organizations.id, org.id))
      .returning();
    logger.info(
      { orgId: org.id, orgName: org.name, number: parsed.data.number },
      'WHATSAPP CONNECTION REQUESTED: connect with `pnpm connect-whatsapp`',
    );
    return c.json({ org: updated ? publicOrg(updated) : null });
  });

  /** Called by the browser after Meta's Embedded Signup popup finishes. */
  r.post('/org/whatsapp/embedded-signup', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    if (!embeddedSignup) return c.json({ error: 'Facebook connection is not configured yet' }, 503);
    const parsed = EmbeddedSignupInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json(fieldErrors(parsed.error), 400);

    let result;
    try {
      result = await completeEmbeddedSignup(embeddedSignup, parsed.data);
    } catch (err) {
      if (err instanceof MetaOnboardingError) {
        logger.warn(
          { orgId: org.id, step: err.step, meta: err.metaError },
          'embedded signup failed',
        );
        return c.json({ error: `WhatsApp connection failed (${err.step}): ${err.message}` }, 502);
      }
      throw err;
    }

    const [taken] = await db
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.waPhoneNumberId, result.phoneNumberId))
      .limit(1);
    if (taken && taken.id !== org.id) {
      return c.json(
        { error: 'This WhatsApp number is already connected to another ZeroMiss account' },
        409,
      );
    }

    const key = embeddedSignup.encryptionKey;
    const [updated] = await db
      .update(organizations)
      .set({
        waStatus: 'connected',
        waPhoneNumberId: result.phoneNumberId,
        waWabaId: result.wabaId,
        waAccessToken: encrypt(result.accessToken, key),
        waTwoStepPin: result.pin ? encrypt(result.pin, key) : null,
        waDisplayPhone: result.displayPhone,
      })
      .where(eq(organizations.id, org.id))
      .returning();
    logger.info(
      {
        orgId: org.id,
        wabaId: result.wabaId,
        phoneNumberId: result.phoneNumberId,
        flow: parsed.data.flow,
      },
      'WhatsApp connected via Embedded Signup',
    );
    return c.json({ org: updated ? publicOrg(updated) : null });
  });

  r.post('/org/go-live', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const [updated] = await db
      .update(organizations)
      .set({ onboardingCompletedAt: org.onboardingCompletedAt ?? new Date() })
      .where(eq(organizations.id, org.id))
      .returning();
    return c.json({ org: updated ? publicOrg(updated) : null });
  });

  // ─── Agents ───────────────────────────────────────────────────

  r.get('/agents', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const rows = await db
      .select()
      .from(agents)
      .where(eq(agents.orgId, org.id))
      .orderBy(asc(agents.name));
    return c.json({ agents: rows });
  });

  r.post('/agents', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const parsed = AgentInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json(fieldErrors(parsed.error), 400);
    const [row] = await db
      .insert(agents)
      .values({ ...parsed.data, orgId: org.id })
      .returning();
    return c.json({ agent: row }, 201);
  });

  r.patch('/agents/:id', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const parsed = AgentInput.partial().safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json(fieldErrors(parsed.error), 400);
    const [row] = await db
      .update(agents)
      .set(parsed.data)
      .where(and(eq(agents.id, c.req.param('id')), eq(agents.orgId, org.id)))
      .returning();
    return row ? c.json({ agent: row }) : c.json({ error: 'Not found' }, 404);
  });

  r.delete('/agents/:id', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const [row] = await db
      .delete(agents)
      .where(and(eq(agents.id, c.req.param('id')), eq(agents.orgId, org.id)))
      .returning({ id: agents.id });
    return row ? c.json({ ok: true }) : c.json({ error: 'Not found' }, 404);
  });

  // ─── Listings ─────────────────────────────────────────────────

  r.get('/listings', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const rows = await db
      .select()
      .from(listings)
      .where(eq(listings.orgId, org.id))
      .orderBy(asc(listings.ref))
      .limit(1000);
    return c.json({ listings: rows });
  });

  r.post('/listings', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const parsed = ListingInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json(fieldErrors(parsed.error), 400);
    const [row] = await db
      .insert(listings)
      .values({ ...parsed.data, orgId: org.id })
      .onConflictDoUpdate({
        target: [listings.orgId, listings.ref],
        set: { ...parsed.data, active: true },
      })
      .returning();
    return c.json({ listing: row }, 201);
  });

  /** Body: raw CSV text (same columns as apps/api/seed/listings.csv). Upserts by ref. */
  r.post('/listings/import', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    let rows;
    try {
      rows = parseListingsCsv(await c.req.text());
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : 'Invalid CSV' }, 400);
    }
    if (!rows.length) return c.json({ error: 'The CSV has no rows' }, 400);
    if (rows.length > 5000) return c.json({ error: 'Max 5000 listings per import' }, 400);
    await db.transaction(async (tx) => {
      for (const l of rows) {
        await tx
          .insert(listings)
          .values({ ...l, orgId: org.id, active: true })
          .onConflictDoUpdate({
            target: [listings.orgId, listings.ref],
            set: {
              title: l.title,
              purpose: l.purpose,
              area: l.area,
              propertyType: l.propertyType,
              beds: l.beds,
              priceAed: l.priceAed,
              url: l.url,
              details: l.details,
              active: true,
            },
          });
      }
    });
    return c.json({ imported: rows.length });
  });

  r.patch('/listings/:id', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const parsed = ListingInput.partial()
      .extend({ active: z.boolean() })
      .partial()
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json(fieldErrors(parsed.error), 400);
    const [row] = await db
      .update(listings)
      .set(parsed.data)
      .where(and(eq(listings.id, c.req.param('id')), eq(listings.orgId, org.id)))
      .returning();
    return row ? c.json({ listing: row }) : c.json({ error: 'Not found' }, 404);
  });

  r.delete('/listings/:id', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const [row] = await db
      .delete(listings)
      .where(and(eq(listings.id, c.req.param('id')), eq(listings.orgId, org.id)))
      .returning({ id: listings.id });
    return row ? c.json({ ok: true }) : c.json({ error: 'Not found' }, 404);
  });

  // ─── Test chat (sandbox lead: AI runs for real, nothing is sent on WhatsApp) ──

  const sandboxWaId = (c: Ctx) => `sandbox-${c.get('user').id}`;

  async function sandboxLead(c: Ctx, orgId: string) {
    const [row] = await db
      .select()
      .from(leads)
      .where(and(eq(leads.orgId, orgId), eq(leads.waId, sandboxWaId(c))))
      .limit(1);
    return row ?? null;
  }

  r.get('/test-chat', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const lead = await sandboxLead(c, org.id);
    const rows = lead
      ? await db
          .select({
            id: messages.id,
            direction: messages.direction,
            body: messages.body,
            createdAt: messages.createdAt,
          })
          .from(messages)
          .where(eq(messages.leadId, lead.id))
          .orderBy(asc(messages.createdAt))
      : [];
    return c.json({ lead, messages: rows });
  });

  r.post('/test-chat', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const parsed = z
      .object({ text: z.string().trim().min(1).max(2000) })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json(fieldErrors(parsed.error), 400);
    const now = new Date();
    const [lead] = await db
      .insert(leads)
      .values({
        orgId: org.id,
        waId: sandboxWaId(c),
        name: 'Test buyer',
        source: SANDBOX_SOURCE,
        lastInboundAt: now,
      })
      .onConflictDoUpdate({ target: [leads.orgId, leads.waId], set: { lastInboundAt: now } })
      .returning({ id: leads.id });
    if (!lead) throw new Error('sandbox lead upsert failed');
    const [msg] = await db
      .insert(messages)
      .values({
        leadId: lead.id,
        direction: 'in',
        sender: 'lead',
        body: parsed.data.text,
        waMessageId: `sandbox.${randomUUID()}`,
        createdAt: now,
      })
      .returning({ id: messages.id });
    if (!msg) throw new Error('sandbox message insert failed');
    await enqueue({ messageId: msg.id, leadId: lead.id });
    return c.json({ ok: true }, 202);
  });

  r.delete('/test-chat', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    await db.delete(leads).where(and(eq(leads.orgId, org.id), eq(leads.waId, sandboxWaId(c))));
    return c.json({ ok: true });
  });

  // ─── Leads dashboard ──────────────────────────────────────────

  r.get('/leads', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const rows = await db
      .select()
      .from(leads)
      .where(and(eq(leads.orgId, org.id), ne(leads.source, SANDBOX_SOURCE)))
      .orderBy(desc(leads.lastInboundAt))
      .limit(200);
    const ids = rows.map((l) => l.id);
    const last = ids.length
      ? await db
          .selectDistinctOn([messages.leadId], {
            leadId: messages.leadId,
            body: messages.body,
            direction: messages.direction,
            createdAt: messages.createdAt,
          })
          .from(messages)
          .where(inArray(messages.leadId, ids))
          .orderBy(messages.leadId, desc(messages.createdAt))
      : [];
    const byLead = new Map(last.map((m) => [m.leadId, m]));
    return c.json({ leads: rows.map((l) => ({ ...l, lastMessage: byLead.get(l.id) ?? null })) });
  });

  r.get('/leads/:id', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const [lead] = await db
      .select()
      .from(leads)
      .where(and(eq(leads.id, c.req.param('id')), eq(leads.orgId, org.id)))
      .limit(1);
    if (!lead) return c.json({ error: 'Not found' }, 404);
    const rows = await db
      .select()
      .from(messages)
      .where(eq(messages.leadId, lead.id))
      .orderBy(asc(messages.createdAt))
      .limit(500);
    return c.json({ lead, messages: rows });
  });

  r.get('/stats', async (c) => {
    const org = await orgFor(c);
    if (!org) return noOrg(c);
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const real = and(eq(leads.orgId, org.id), ne(leads.source, SANDBOX_SOURCE));
    const byStatus = await db
      .select({ status: leads.status, n: count() })
      .from(leads)
      .where(real)
      .groupBy(leads.status);
    const [week] = await db
      .select({ n: count() })
      .from(leads)
      .where(and(real, gte(leads.createdAt, since)));
    const [agentCount] = await db
      .select({ n: count() })
      .from(agents)
      .where(and(eq(agents.orgId, org.id), eq(agents.active, true)));
    const [listingCount] = await db
      .select({ n: count() })
      .from(listings)
      .where(and(eq(listings.orgId, org.id), eq(listings.active, true)));
    return c.json({
      leadsByStatus: Object.fromEntries(byStatus.map((s) => [s.status, s.n])),
      leadsLast7Days: week?.n ?? 0,
      activeAgents: agentCount?.n ?? 0,
      activeListings: listingCount?.n ?? 0,
    });
  });

  return r;
}
