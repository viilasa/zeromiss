/**
 * Chat with ZeroMiss from your terminal, exactly as a WhatsApp buyer would.
 * Sends signed fake webhooks to the running API; the worker replies (dry run) and we print it.
 *
 *   pnpm chat                       # buyer +971 50 999 0001
 *   pnpm chat -- --from 971509990002 --name "Sara"
 *
 * Commands: /lead (show what was captured)  /reset (forget this buyer)  /quit
 */
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { and, asc, createDb, eq, gt, leads, messages, organizations } from '@zeromiss/db';
import { loadEnv } from '../env.node.ts';
import { buildTextWebhook, postSignedWebhook, SIM_PHONE_NUMBER_ID } from './sim.ts';

const { values: args } = parseArgs({
  options: {
    from: { type: 'string', default: '971509990001' },
    name: { type: 'string', default: 'Test Buyer' },
  },
});
const env = loadEnv();
if (!env.WA_APP_SECRET) {
  console.error('WA_APP_SECRET is not set in .env');
  process.exit(1);
}
const phoneNumberId = process.env.SEED_WA_PHONE_NUMBER_ID || SIM_PHONE_NUMBER_ID;
const webhookUrl = `http://localhost:${env.PORT}/webhooks/whatsapp`;
const { db, sql } = createDb(env.DATABASE_URL, { max: 2 });

const [org] = await db
  .select()
  .from(organizations)
  .where(eq(organizations.waPhoneNumberId, phoneNumberId))
  .limit(1);
if (!org) {
  console.error(`No organization with phone_number_id "${phoneNumberId}". Run "pnpm seed" first.`);
  process.exit(1);
}

const c = { dim: '\x1b[2m', green: '\x1b[32m', amber: '\x1b[33m', reset: '\x1b[0m' };
const findLead = async () =>
  (
    await db
      .select()
      .from(leads)
      .where(and(eq(leads.orgId, org.id), eq(leads.waId, args.from)))
      .limit(1)
  )[0];

console.log(
  `${c.dim}Chatting with ${org.name} as ${args.name} (+${args.from}). /lead /reset /quit${c.reset}\n`,
);
const rl = createInterface({ input: process.stdin, output: process.stdout });

async function waitForReplies(since: Date, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  let lastStatus = (await findLead())?.status;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 700));
    const lead = await findLead();
    if (!lead) continue;
    if (lead.status !== lastStatus) {
      console.log(`${c.amber}  [lead status: ${lastStatus} → ${lead.status}]${c.reset}`);
      if (lead.status === 'handed_off') {
        console.log(
          `${c.amber}  [handoff (${lead.handoffReason}): ${lead.handoffSummary}]${c.reset}`,
        );
      }
      lastStatus = lead.status;
    }
    const out = await db
      .select()
      .from(messages)
      .where(
        and(
          eq(messages.leadId, lead.id),
          eq(messages.direction, 'out'),
          gt(messages.createdAt, since),
        ),
      )
      .orderBy(asc(messages.createdAt));
    if (out.length) {
      for (const m of out) console.log(`${c.green}ZeroMiss:${c.reset} ${m.body}`);
      return;
    }
  }
  console.log(
    `${c.dim}  (no reply. Is the worker running? Handed-off leads get no AI reply.)${c.reset}`,
  );
}

try {
  for (;;) {
    const text = (await rl.question('You: ')).trim();
    if (!text) continue;
    if (text === '/quit') break;
    if (text === '/reset') {
      await db.delete(leads).where(and(eq(leads.orgId, org.id), eq(leads.waId, args.from)));
      console.log(`${c.dim}  (buyer forgotten. Next message starts a new lead)${c.reset}`);
      continue;
    }
    if (text === '/lead') {
      const l = await findLead();
      console.log(c.dim + JSON.stringify(l ?? null, null, 2) + c.reset);
      continue;
    }
    const sentAt = new Date(Date.now() - 1000);
    const res = await postSignedWebhook(
      webhookUrl,
      env.WA_APP_SECRET,
      buildTextWebhook({ phoneNumberId, from: args.from, name: args.name, text }),
    ).catch((err: unknown) => {
      console.error(`Could not reach the API at ${webhookUrl}. Is "pnpm dev" running?`, err);
      return null;
    });
    if (!res) continue;
    if (!res.ok) {
      console.error(`Webhook rejected: ${res.status} ${await res.text()}`);
      continue;
    }
    await waitForReplies(sentAt);
  }
} finally {
  rl.close();
  await sql.end();
}
