/**
 * Manual WhatsApp connection for a brokerage (until Meta Embedded Signup is approved).
 *
 *   pnpm connect-whatsapp                      # list orgs waiting for a connection
 *   pnpm connect-whatsapp -- --org <orgId> --phone-number-id <id> --token <token> [--display "+971 50 123 4567"]
 *
 * The token is stored encrypted (ENCRYPTION_KEY).
 */
import { parseArgs } from 'node:util';
import { createDb, eq, organizations } from '@zeromiss/db';
import { loadEnv } from '../env.node.ts';
import { encrypt, parseKey } from '../lib/crypto.ts';

const { values: a } = parseArgs({
  options: {
    org: { type: 'string' },
    'phone-number-id': { type: 'string' },
    token: { type: 'string' },
    display: { type: 'string' },
    waba: { type: 'string' },
  },
});
const env = loadEnv();
const { db, sql } = createDb(env.DATABASE_URL, { max: 1 });

try {
  if (!a.org) {
    const waiting = await db
      .select({
        id: organizations.id,
        name: organizations.name,
        number: organizations.waRequestedNumber,
        status: organizations.waStatus,
      })
      .from(organizations)
      .where(eq(organizations.waStatus, 'requested'));
    if (!waiting.length) console.log('No brokerages are waiting for a WhatsApp connection.');
    for (const o of waiting) console.log(`${o.id}  ${o.name}  wants ${o.number ?? '?'}`);
  } else {
    if (!a['phone-number-id'] || !a.token) {
      throw new Error('--phone-number-id and --token are required');
    }
    const [row] = await db
      .update(organizations)
      .set({
        waStatus: 'connected',
        waPhoneNumberId: a['phone-number-id'],
        waAccessToken: encrypt(a.token, parseKey(env.ENCRYPTION_KEY)),
        waDisplayPhone: a.display ?? null,
        waWabaId: a.waba ?? null,
      })
      .where(eq(organizations.id, a.org))
      .returning({ name: organizations.name });
    console.log(row ? `Connected WhatsApp for "${row.name}".` : 'Organization not found.');
  }
} finally {
  await sql.end();
}
