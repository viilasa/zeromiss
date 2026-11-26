import { API_URL } from './config.ts';

export interface PilotRequestPayload {
  name: string;
  brokerage: string;
  whatsapp: string;
  agentsRange: string;
  leadsRange: string;
  website?: string;
}

export type FieldErrors = Partial<Record<keyof PilotRequestPayload, string[]>>;

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields: FieldErrors = {},
  ) {
    super(message);
  }
}

export async function submitPilotRequest(payload: PilotRequestPayload): Promise<{ id?: string }> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/pilot-requests`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }
  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    fields?: FieldErrors;
    id?: string;
  };
  if (!res.ok) {
    throw new ApiError(
      json.error ?? 'Something went wrong. Please try again.',
      res.status,
      json.fields,
    );
  }
  return { id: json.id };
}
