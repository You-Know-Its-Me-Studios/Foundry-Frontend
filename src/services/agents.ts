import { API_ROOT, request } from "./api";

/** An area of Foundry an AI agent can be given, with what Read and Write each allow. */
export type AgentArea = { id: string; label: string; read: string; write: string };
export type PersonalToken = {
  id: string;
  name: string;
  /** The token's first characters, enough to recognize it. */
  prefix: string;
  createdAt: string;
  scopes: string[];
  dailyWriteLimit?: number | null;
  allowedProjectIds?: string[];
  /** A token from before per-area access that may also claim card file scope and post Session Capsules. */
  coordination: boolean;
  lastUsedAt?: string;
};
export type ConnectedApp = {
  grantId: string;
  clientId: string;
  name: string;
  redirectHost: string;
  scopes: string[];
  connectedAt: string;
  lastUsedAt?: string;
};
export type AgentActivityEntry = {
  id: string;
  via: { kind: "token" | "app"; name: string };
  tool: string;
  target?: { kind: string; id: string };
  failed?: true;
  at: string;
};

const segment = encodeURIComponent;
/** AI Agents settings: personal tokens, connected apps and what agents did. */
export const agentsApi = {
  tokens: (signal?: AbortSignal) =>
    request<{
      items: PersonalToken[];
      limit: number;
      areas: AgentArea[];
      panicFrozen?: boolean;
      panicFrozenAt?: string | null;
    }>("/agents/tokens", "GET", undefined, { signal }),
  createToken: (
    name: string,
    scopes: string[],
    options?: { dailyWriteLimit?: number; allowedProjectIds?: string[] }
  ) =>
    request<{ token: string; item: PersonalToken }>("/agents/tokens", "POST", {
      name,
      scopes,
      ...(options?.dailyWriteLimit ? { dailyWriteLimit: options.dailyWriteLimit } : {}),
      ...(options?.allowedProjectIds?.length ? { allowedProjectIds: options.allowedProjectIds } : {})
    }),
  revokeToken: (id: string) => request<void>(`/agents/tokens/${segment(id)}`, "DELETE"),
  panicFreeze: (revokeAllTokens = false) =>
    request<{ panicFrozen: boolean; panicFrozenAt: string; revokedTokens: number }>(
      "/agents/panic-freeze",
      "POST",
      { revokeAllTokens }
    ),
  panicUnfreeze: () =>
    request<{ panicFrozen: boolean }>("/agents/panic-unfreeze", "POST", {}),
  apps: (signal?: AbortSignal) => request<{ items: ConnectedApp[] }>("/agents/apps", "GET", undefined, { signal }),
  revokeApp: (grantId: string) => request<void>(`/agents/apps/${segment(grantId)}`, "DELETE"),
  activity: (page: number, signal?: AbortSignal) =>
    request<{ items: AgentActivityEntry[]; page: number; next?: number; keepDays: number }>(
      `/agents/activity?${new URLSearchParams({ page: String(page) })}`,
      "GET",
      undefined,
      { signal }
    )
};

/** Foundry's MCP server is /mcp on the API host; a same-origin API (local development) reaches it
 * through the /api/mcp alias. */
export const mcpEndpoint = () => {
  const api = new URL(API_ROOT, window.location.origin);
  return api.origin === window.location.origin
    ? new URL(`${API_ROOT}/mcp`, window.location.origin).href
    : new URL("/mcp", api.origin).href;
};
