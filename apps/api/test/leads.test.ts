import { describe, expect, it } from 'vitest';
import type { Lead } from '@zeromiss/db';
import { toClaudeHistory } from '../src/ai/history.ts';
import { pickAgent } from '../src/leads/handoff.ts';
import {
  fallbackSummary,
  isHot,
  LeadUpdate,
  nextStatus,
  toLeadPatch,
} from '../src/leads/qualify.ts';

const base: Lead = {
  id: 'l1',
  orgId: 'o1',
  waId: '971501',
  name: null,
  source: 'whatsapp',
  status: 'new',
  intent: null,
  budgetAed: null,
  payment: null,
  areas: [],
  beds: null,
  timeline: null,
  timelineMonths: null,
  wantsViewing: false,
  handoffSummary: null,
  handoffReason: null,
  handedOffAt: null,
  language: null,
  assignedAgentId: null,
  lastInboundAt: null,
  createdAt: new Date(),
};

describe('hot-lead rule', () => {
  it('needs budget + timeline <= 3 months + viewing', () => {
    expect(isHot({ budgetAed: 2e6, timelineMonths: 1, wantsViewing: true })).toBe(true);
    expect(isHot({ budgetAed: 2e6, timelineMonths: 3, wantsViewing: true })).toBe(true);
    expect(isHot({ budgetAed: 2e6, timelineMonths: 4, wantsViewing: true })).toBe(false);
    expect(isHot({ budgetAed: null, timelineMonths: 1, wantsViewing: true })).toBe(false);
    expect(isHot({ budgetAed: 2e6, timelineMonths: 1, wantsViewing: false })).toBe(false);
  });

  it('moves new → qualifying → hot and never leaves handed_off', () => {
    expect(nextStatus(base)).toBe('new');
    expect(nextStatus({ ...base, intent: 'buy' })).toBe('qualifying');
    expect(nextStatus({ ...base, budgetAed: 1e6, timelineMonths: 0, wantsViewing: true })).toBe(
      'hot',
    );
    expect(nextStatus({ ...base, status: 'handed_off', intent: 'buy' })).toBe('handed_off');
  });
});

describe('update_lead input', () => {
  it('maps tool fields to columns and rejects unknown fields', () => {
    const u = LeadUpdate.parse({
      intent: 'buy',
      budget_aed: 2500000,
      timeline_months: 1,
      wants_viewing: true,
    });
    expect(toLeadPatch(u)).toEqual({
      intent: 'buy',
      budgetAed: 2500000,
      timelineMonths: 1,
      wantsViewing: true,
    });
    expect(LeadUpdate.safeParse({ price: 1 }).success).toBe(false);
    expect(LeadUpdate.safeParse({ budget_aed: -5 }).success).toBe(false);
  });
});

describe('fallbackSummary', () => {
  it('writes an agent-ready one-liner', () => {
    expect(
      fallbackSummary({
        ...base,
        intent: 'buy',
        beds: 2,
        areas: ['Dubai Marina'],
        budgetAed: 2500000,
        payment: 'mortgage',
        timeline: 'next month',
        wantsViewing: true,
      }),
    ).toBe('Buy 2BR Dubai Marina · AED 2.5M mortgage · next month · wants viewing');
    expect(fallbackSummary(base)).toBe('New WhatsApp lead');
  });
});

describe('pickAgent', () => {
  const agents = [
    { id: 'a', areas: ['Dubai Marina'], active: true },
    { id: 'b', areas: ['Downtown Dubai'], active: true },
    { id: 'c', areas: ['dubai marina'], active: true },
    { id: 'd', areas: ['Dubai Marina'], active: false },
  ];
  it('prefers area match, then lowest load, ignoring inactive', () => {
    expect(
      pickAgent(
        agents,
        ['Dubai Marina'],
        new Map([
          ['a', 3],
          ['c', 1],
        ]),
      ),
    ).toBe('c');
    expect(
      pickAgent(
        agents,
        ['JVC'],
        new Map([
          ['a', 2],
          ['b', 0],
          ['c', 5],
        ]),
      ),
    ).toBe('b');
    expect(pickAgent([], ['JVC'], new Map())).toBeUndefined();
  });
});

describe('toClaudeHistory', () => {
  it('merges same-role turns and starts with the user', () => {
    expect(
      toClaudeHistory([
        { direction: 'out', sender: 'ai', body: 'stale' },
        { direction: 'in', sender: 'lead', body: 'hi' },
        { direction: 'in', sender: 'lead', body: '2BR marina' },
        { direction: 'out', sender: 'ai', body: 'Great!' },
        { direction: 'out', sender: 'agent', body: 'Ahmed here' },
      ]),
    ).toEqual([
      { role: 'user', content: 'hi\n2BR marina' },
      { role: 'assistant', content: 'Great!\n(Human agent replied) Ahmed here' },
    ]);
  });
});
