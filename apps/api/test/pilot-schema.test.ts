import { describe, expect, it } from 'vitest';
import { normalizeWhatsapp, PilotRequestInput } from '../src/routes/pilot-schema.ts';

describe('normalizeWhatsapp', () => {
  it.each([
    ['+971 50 123 4567', '+971501234567'],
    ['00971501234567', '+971501234567'],
    ['050-123-4567', '+971501234567'],
    ['971501234567', '+971501234567'],
    ['+44 (20) 7946 0958', '+442079460958'],
  ])('%s → %s', (input, expected) => {
    expect(normalizeWhatsapp(input)).toBe(expected);
  });
});

describe('PilotRequestInput', () => {
  const valid = {
    name: 'Sara Khan',
    brokerage: 'Marina Homes',
    whatsapp: '050 123 4567',
    agentsRange: '6-15',
    leadsRange: '100-300',
  };

  it('accepts and normalizes valid input', () => {
    const r = PilotRequestInput.parse(valid);
    expect(r.whatsapp).toBe('+971501234567');
  });

  it('rejects short names, bad numbers and unknown ranges', () => {
    const r = PilotRequestInput.safeParse({
      ...valid,
      name: 'S',
      whatsapp: '123',
      agentsRange: '1000',
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(Object.keys(r.error.flatten().fieldErrors).sort()).toEqual([
        'agentsRange',
        'name',
        'whatsapp',
      ]);
    }
  });
});
