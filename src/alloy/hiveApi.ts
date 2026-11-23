import { API_ROOT, request } from "../services/api";

export type ContextPack = {
  hub: { id: string; name: string };
  format: string;
  version: string;
  generatedAt: string;
  markdown: string;
};
export type TaskBrief = {
  hub: { id: string; name: string };
  task: { id: string; title: string };
  markdown: string;
};
export type ThreadBrief = {
  conversationId: string;
  threadId: string;
  communityId?: string;
  root: { id: string; excerpt: string };
  markdown: string;
};
export type AgentToken = {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt?: string;
};

const segment = encodeURIComponent;
export const hiveApi = {
  pack: (hubId: string, signal?: AbortSignal) =>
    request<ContextPack>(`/hive/hubs/${segment(hubId)}/context`, "GET", undefined, { signal }),
  taskBrief: (hubId: string, taskId: string, signal?: AbortSignal) =>
    request<TaskBrief>(
      `/hive/hubs/${segment(hubId)}/tasks/${segment(taskId)}/brief`,
      "GET",
      undefined,
      { signal }
    ),
  thread: (conversationId: string, threadId: string, signal?: AbortSignal) =>
    request<ThreadBrief>(
      `/hive/threads/${segment(conversationId)}/${segment(threadId)}`,
      "GET",
      undefined,
      { signal }
    ),
  tokens: (signal?: AbortSignal) =>
    request<{ items: AgentToken[]; limit: number }>("/hive/tokens", "GET", undefined, { signal }),
  createToken: (name: string) =>
    request<{ token: string; item: AgentToken }>("/hive/tokens", "POST", { name }),
  revokeToken: (id: string) => request<void>(`/hive/tokens/${segment(id)}`, "DELETE")
};

/** The MCP endpoint a coding agent connects to. */
export const mcpEndpoint = () => new URL(`${API_ROOT}/mcp`, window.location.origin).href;

/** Saves text as a file in the browser. */
export function saveText(name: string, text: string, type = "text/markdown") {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** Task titles from a draft: one per bulleted or numbered line, trimmed to the card title limit. */
export function draftTaskTitles(text: string) {
  return text
    .split("\n")
    .map(line => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter(line => line && !line.endsWith(":"))
    .map(line => line.replace(/\*\*/g, "").slice(0, 160))
    .slice(0, 20);
}

/** A Decision Anchor draft: the first line is its title, the rest its body. */
export function draftAnchor(text: string) {
  const lines = text.trim().split("\n");
  const title = (lines.shift() || "")
    .replace(/^#+\s*/, "")
    .replace(/^title:\s*/i, "")
    .replace(/\*\*/g, "")
    .trim()
    .slice(0, 100);
  return { title, body: lines.join("\n").trim() };
}
