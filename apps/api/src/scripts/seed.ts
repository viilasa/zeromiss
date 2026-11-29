/**
 * Seeds one brokerage: organization + agents (seed/brokerage.json) + listings (CSV).
 * Idempotent: re-running updates the org/agents and upserts listings by ref.
 *
 *   pnpm seed                      # uses seed/listings.csv
 *   pnpm seed path/to/listings.csv
 *
 * Env: SEED_WA_PHONE_NUMBER_ID (defaults to the simulator id), SEED_WA_ACCESS_TOKEN (optional,
 * stored encrypted with ENCRYPTION_KEY).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { agents, and, createDb, eq, listings, organizations, sql } from '@zeromiss/db';
import { loadEnv } from '../env.node.ts';
import { encrypt, parseKey } from '../lib/crypto.ts';
import { parseListingsCsv } from '../seed/csv.ts';
import { SIM_PHONE_NUMBER_ID } from './sim.ts';

const Day = z.array(z.tuple([z.string(), z.string()]));
const Brokerage = z.object({
  name: z.string().min(1),
  timezone: z.string().default('Asia/Dubai'),
  defaultLanguage: z.enum(['en', 'ar']).default('en'),
  aiTone: z.string().default('friendly, professional, concise'),
  agents: z
    .array(
      z.object({
        name: z.string().min(1),
        whatsappNumber: z.string().regex(/^\+[1-9]\d{7,14}$/, 'E.164, e.g. +9715XXXXXXXX'),
        areas: z.array(z.string()).default([]),
        weeklyAvailability: z
          .object({ mon: Day, tue: Day, wed: Day, thu: Day, fri: Day, sat: Day, sun: Day })
          .partial()
          .default({}),
      }),
    )
    .min(1),
});

const seedDir = fileURLToPath(new URL('../../seed/', import.meta.url));
const env = loadEnv();
const csvPath = process.argv[2] ? resolve(process.argv[2]) : resolve(seedDir, 'listings.csv');
const brokerage = Brokerage.parse(
  JSON.parse(readFileSync(resolve(seedDir, 'brokerage.json'), 'utf8')),
);
const rows = parseListingsCsv(readFileSync(csvPath, 'utf8'));

const phoneNumberId = process.env.SEED_WA_PHONE_NUMBER_ID || SIM_PHONE_NUMBER_ID;
const rawToken = process.env.SEED_WA_ACCESS_TOKEN || '';
const waAccessToken = rawToken ? encrypt(rawToken, parseKey(env.ENCRYPTION_KEY)) : null;

const { db, sql: conn } = createDb(env.DATABASE_URL, { max: 1 });
try {
  const orgValues = {
    name: brokerage.name,
    timezone: brokerage.timezone,
    defaultLanguage: brokerage.defaultLanguage,
    aiTone: brokerage.aiTone,
    waPhoneNumberId: phoneNumberId,
    ...(waAccessToken ? { waAccessToken } : {}),
  };
  const [org] = await db
    .insert(organizations)
    .values(orgValues)
    .onConflictDoUpdate({ target: organizations.waPhoneNumberId, set: orgValues })
    .returning();
  if (!org) throw new Error('failed to upsert organization');

  for (const a of brokerage.agents) {
    const [existing] = await db
      .select({ id: agents.id })
      .from(agents)
      .where(and(eq(agents.orgId, org.id), eq(agents.name, a.name)))
      .limit(1);
    const values = { ...a, orgId: org.id, active: true };
    if (existing) await db.update(agents).set(values).where(eq(agents.id, existing.id));
    else await db.insert(agents).values(values);
  }

  for (const l of rows) {
    await db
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
          active: sql`true`,
        },
      });
  }

  console.log(
    `Seeded "${org.name}" (phone_number_id=${phoneNumberId}${waAccessToken ? ', token stored encrypted' : ', no token: dry run'}): ` +
      `${brokerage.agents.length} agents, ${rows.length} listings from ${csvPath}`,
  );
} finally {
  await conn.end();
}
