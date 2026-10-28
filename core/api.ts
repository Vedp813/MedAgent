import { EMBEDDING } from "./embedding.ts";
import { EobStatement, Plan, type StoredEob } from "./plan.ts";

// Typed client for MedAgent's API routes. The web app calls it with baseUrl "" (same origin, cookie session);
// a React Native app passes the deployed URL and an auth header. Plain fetch only.

export type ApiClientOptions = { baseUrl?: string; headers?: () => Record<string, string> | Promise<Record<string, string>>; fetch?: typeof fetch };
export type FaqResult = { id: string; title: string; body: string; score: number };

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function createApiClient({ baseUrl = "", headers, fetch: f = fetch }: ApiClientOptions = {}) {
  async function call<T>(path: string, init: { method: string; body?: unknown }): Promise<T> {
    const res = await f(`${baseUrl}${path}`, {
      method: init.method,
      headers: { "Content-Type": "application/json", ...(await headers?.()) },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(json.error ?? `Request failed (${res.status})`, res.status);
    return json as T;
  }

  return {
    // Insurance (card / typed in) and EOB statements are stored separately; the engine combines them.
    getPlan: () => call<{ card: Plan | null; eobs: StoredEob[] }>("/api/plan", { method: "GET" }),
    savePlan: (plan: Plan) => call<{ stored: "account" | "session" }>("/api/plan", { method: "PUT", body: Plan.parse(plan) }),
    clearPlan: () => call<{ ok: true }>("/api/plan", { method: "DELETE" }),
    saveEob: (eob: EobStatement) => call<{ stored: "account" | "session"; id: string }>("/api/plan/eobs", { method: "POST", body: EobStatement.parse(eob) }),
    deleteEob: (id: string) => call<{ ok: true }>(`/api/plan/eobs/${encodeURIComponent(id)}`, { method: "DELETE" }),
    // `vector` = the question embedded on-device with EMBEDDING; the question text itself is never sent.
    searchKnowledge: (vector: ArrayLike<number>) =>
      call<{ results: FaqResult[] }>("/api/knowledge/search", { method: "POST", body: { modelId: EMBEDDING.modelId, vector: Array.from(vector) } }),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
