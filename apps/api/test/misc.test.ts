import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decrypt, encrypt, parseKey } from '../src/lib/crypto.ts';
import { parseListingsCsv } from '../src/seed/csv.ts';

describe('crypto', () => {
  const key = parseKey(randomBytes(32).toString('base64'));
  it('round-trips and detects tampering', () => {
    const ct = encrypt('EAAG-secret-token', key);
    expect(ct.startsWith('v1:')).toBe(true);
    expect(decrypt(ct, key)).toBe('EAAG-secret-token');
    const parts = ct.split(':');
    parts[3] = Buffer.from('evil').toString('base64');
    expect(() => decrypt(parts.join(':'), key)).toThrow();
  });
  it('rejects bad keys', () => {
    expect(() => parseKey(undefined)).toThrow();
    expect(() => parseKey(Buffer.from('short').toString('base64'))).toThrow();
  });
});

describe('listings CSV', () => {
  it('parses the bundled seed file, extra columns go to details', () => {
    const rows = parseListingsCsv(
      readFileSync(new URL('../seed/listings.csv', import.meta.url), 'utf8'),
    );
    expect(rows.length).toBeGreaterThan(10);
    expect(rows[0]).toMatchObject({
      ref: 'DEMO-101',
      purpose: 'sale',
      beds: 2,
      priceAed: 2400000,
      url: null,
    });
    expect(rows[0]?.details).toMatchObject({ size_sqft: '1250', view: 'marina' });
  });
  it('reports the bad row', () => {
    expect(() =>
      parseListingsCsv(
        'ref,title,purpose,area,property_type,beds,price_aed,url\nX,T,lease,A,apt,1,100,\n',
      ),
    ).toThrow(/row 2: purpose/);
  });
});

describe('parseEnv', () => {
  it('trims pasted values', async () => {
    const { parseEnv } = await import('../src/env.ts');
    const env = parseEnv({
      DATABASE_URL: ' postgresql://u:p@h:5432/db\n',
      WA_APP_SECRET: 'abc123 \n',
    });
    expect(env.WA_APP_SECRET).toBe('abc123');
    expect(env.DATABASE_URL).toBe('postgresql://u:p@h:5432/db');
  });
});
