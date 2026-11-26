import { API_URL } from './config.ts';
import { ApiError, type FieldErrors } from './api.ts';
import { supabase } from './supabase.ts';

// ─── Types (mirror apps/api/src/routes/app.ts responses) ─────────

export type WaStatus = 'not_connected' | 'requested' | 'connected';
export type LeadStatus = 'new' | 'qualifying' | 'hot' | 'warm' | 'cold' | 'handed_off' | 'closed';

export interface Org {
  id: string;
  name: string;
  plan: string;
  timezone: string;
  defaultLanguage: 'en' | 'ar';
  aiTone: string;
  waStatus: WaStatus;
  waDisplayPhone: string | null;
  waRequestedNumber: string | null;
  onboardingCompletedAt: string | null;
  trialEndsAt: string | null;
  createdAt: string;
}

export interface Me {
  user: { id: string; email: string | null };
  org: Org | null;
}

export interface Agent {
  id: string;
  name: string;
  whatsappNumber: string;
  areas: string[];
  active: boolean;
}

export interface Listing {
  id: string;
  ref: string;
  title: string;
  purpose: 'sale' | 'rent';
  area: string;
  propertyType: string;
  beds: number;
  priceAed: number;
  url: string | null;
  active: boolean;
}

export interface ChatMessage {
  id: string;
  direction: 'in' | 'out';
  body: string;
  createdAt: string;
  sender?: 'lead' | 'ai' | 'agent';
}

export interface Lead {
  id: string;
  waId: string;
  name: string | null;
  source: string | null;
  status: LeadStatus;
  intent: 'buy' | 'rent' | null;
  budgetAed: number | null;
  payment: 'cash' | 'mortgage' | null;
  areas: string[];
  beds: number | null;
  timeline: string | null;
  wantsViewing: boolean;
  handoffSummary: string | null;
  handoffReason: string | null;
  assignedAgentId: string | null;
  lastInboundAt: string | null;
  createdAt: string;
  lastMessage?: { body: string; direction: 'in' | 'out'; createdAt: string } | null;
}

export interface Stats {
  leadsByStatus: Partial<Record<LeadStatus, number>>;
  leadsLast7Days: number;
  activeAgents: number;
  activeListings: number;
}

// ─── Client ─────────────────────────────────────────────────────

async function request<T>(method: string, path: string, body?: unknown, raw = false): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/app${path}`, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'content-type': raw ? 'text/csv' : 'application/json' } : {}),
      },
      body: body === undefined ? undefined : raw ? (body as string) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }
  const json = (await res.json().catch(() => ({}))) as T & { error?: string; fields?: FieldErrors };
  if (!res.ok) throw new ApiError(json.error ?? 'Something went wrong', res.status, json.fields);
  return json;
}

export const appApi = {
  me: () => request<Me>('GET', '/me'),
  createOrg: (b: Partial<Org>) => request<{ org: Org }>('POST', '/org', b),
  updateOrg: (b: Partial<Org>) => request<{ org: Org }>('PATCH', '/org', b),
  requestWhatsapp: (number: string) =>
    request<{ org: Org }>('POST', '/org/whatsapp/request', { number }),
  goLive: () => request<{ org: Org }>('POST', '/org/go-live'),
  connectWhatsapp: (b: {
    code: string;
    wabaId: string;
    phoneNumberId?: string;
    businessId?: string;
    flow: 'cloud' | 'business_app';
  }) => request<{ org: Org }>('POST', '/org/whatsapp/embedded-signup', b),

  agents: () => request<{ agents: Agent[] }>('GET', '/agents'),
  addAgent: (b: { name: string; whatsappNumber: string; areas: string[] }) =>
    request<{ agent: Agent }>('POST', '/agents', b),
  updateAgent: (id: string, b: Partial<Agent>) =>
    request<{ agent: Agent }>('PATCH', `/agents/${id}`, b),
  deleteAgent: (id: string) => request<{ ok: true }>('DELETE', `/agents/${id}`),

  listings: () => request<{ listings: Listing[] }>('GET', '/listings'),
  addListing: (b: Omit<Listing, 'id' | 'active'>) =>
    request<{ listing: Listing }>('POST', '/listings', b),
  importListings: (csv: string) =>
    request<{ imported: number }>('POST', '/listings/import', csv, true),
  updateListing: (id: string, b: Partial<Listing>) =>
    request<{ listing: Listing }>('PATCH', `/listings/${id}`, b),
  deleteListing: (id: string) => request<{ ok: true }>('DELETE', `/listings/${id}`),

  testChat: () => request<{ lead: Lead | null; messages: ChatMessage[] }>('GET', '/test-chat'),
  sendTestMessage: (text: string) => request<{ ok: true }>('POST', '/test-chat', { text }),
  resetTestChat: () => request<{ ok: true }>('DELETE', '/test-chat'),

  leads: () => request<{ leads: Lead[] }>('GET', '/leads'),
  lead: (id: string) => request<{ lead: Lead; messages: ChatMessage[] }>('GET', `/leads/${id}`),
  stats: () => request<Stats>('GET', '/stats'),
};
