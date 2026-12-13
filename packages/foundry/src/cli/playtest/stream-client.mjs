const ERGO_TOOL_RE = /<ctrl3>([\s\S]*?)<ctrl4>/g;
const ERGO_THINK_RE = /<ctrl1>([\s\S]*?)<ctrl2>/g;

export function normalizeChatEndpoint(endpoint) {
  const clean = String(endpoint || "").trim().replace(/\/+$/, "");
  if (!clean) return "";
  if (clean.endsWith("/chat/completions")) return clean;
  if (clean.endsWith("/v1")) return `${clean}/chat/completions`;
  return `${clean}/v1/chat/completions`;
}

/**
 * Fallback parser for raw Amazon-FMR/Ergo control tokens (<ctrl1>..<ctrl2> reasoning
 * and <ctrl3>{"name":...,"arguments":...}<ctrl4> tool calls) when an inference server
 * streams raw text instead of structured OpenAI tool_calls deltas.
 */
export function parseErgoControlTokens(text) {
  const raw = String(text || "");
  const reasoningParts = [];
  const toolCalls = [];

  let stripped = raw.replace(ERGO_THINK_RE, (_m, inner) => {
    const clean = String(inner || "").trim();
    if (clean) reasoningParts.push(clean);
    return "";
  });

  let idx = 0;
  stripped = stripped.replace(ERGO_TOOL_RE, (_m, inner) => {
    const body = String(inner || "").trim();
    try {
      const parsed = JSON.parse(body);
      if (parsed && typeof parsed.name === "string") {
        toolCalls.push({
          id: `ergo_call_${++idx}`,
          type: "function",
          function: {
            name: parsed.name,
            arguments:
              typeof parsed.arguments === "string"
                ? parsed.arguments
                : JSON.stringify(parsed.arguments ?? {}),
          },
        });
      }
    } catch {
      // ignore malformed control block
    }
    return "";
  });

  return {
    content: stripped.trim(),
    reasoning: reasoningParts.join("\n").trim(),
    toolCalls,
  };
}

function finalizeToolCalls(toolMap) {
  return [...toolMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, tc], i) => ({
      id: tc.id || `call_${i + 1}`,
      type: "function",
      function: {
        name: tc.name || "",
        arguments: tc.arguments || "{}",
      },
    }))
    .filter(tc => tc.function.name);
}

/**
 * Stream a chat completion with tool calls from any OpenAI-compatible / vLLM / llama.cpp /
 * SGLang / Ollama / Foundry Ergo endpoint. Zero runtime dependencies.
 */
export async function streamChatCompletion({
  endpoint,
  model = "ergo-playtest",
  apiKey = "",
  messages,
  tools,
  temperature = 0.4,
  maxTokens = 2048,
  timeoutMs = 120000,
  onReasoning = () => {},
  onContent = () => {},
  onToolDelta = () => {},
  signal,
}) {
  const url = normalizeChatEndpoint(endpoint);
  if (!url) {
    throw new Error(
      "No playtest model endpoint is configured. Set one with `/endpoint http://127.0.0.1:8000/v1` " +
        "or FOUNDRY_PLAYTEST_ENDPOINT, or run `smoke` mode for deterministic local checks without a model.",
    );
  }

  const headers = { "Content-Type": "application/json" };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const body = {
    model,
    messages,
    stream: true,
    temperature,
    max_tokens: maxTokens,
  };
  if (Array.isArray(tools) && tools.length > 0) {
    body.tools = tools;
    body.tool_choice = "auto";
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`Model request timed out after ${timeoutMs}ms`)), timeoutMs);
  const onExternalAbort = () => controller.abort(signal?.reason || new Error("Aborted"));
  signal?.addEventListener("abort", onExternalAbort, { once: true });

  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onExternalAbort);
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Could not reach playtest model endpoint (${url}): ${msg}`);
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    clearTimeout(timer);
    signal?.removeEventListener("abort", onExternalAbort);
    throw new Error(`Model endpoint returned HTTP ${res.status} (${url}): ${errText.slice(0, 300)}`);
  }

  const contentType = String(res.headers.get("content-type") || "").toLowerCase();

  // Handle non-streaming JSON responses gracefully
  if (contentType.includes("application/json")) {
    try {
      const json = await res.json();
      const msg = json?.choices?.[0]?.message || {};
      let content = typeof msg.content === "string" ? msg.content : "";
      let reasoning = typeof msg.reasoning_content === "string" ? msg.reasoning_content : "";
      let toolCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];

      if (toolCalls.length === 0 && (content.includes("<ctrl3>") || content.includes("<ctrl1>"))) {
        const parsed = parseErgoControlTokens(content);
        content = parsed.content;
        if (parsed.reasoning) reasoning = reasoning ? `${reasoning}\n${parsed.reasoning}` : parsed.reasoning;
        toolCalls = parsed.toolCalls;
      }

      if (reasoning) onReasoning(reasoning);
      if (content) onContent(content);
      return {
        content,
        reasoning,
        toolCalls,
        finishReason: json?.choices?.[0]?.finish_reason || "stop",
        usage: json?.usage || null,
      };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onExternalAbort);
    }
  }

  // Stream SSE chunks
  const reader = res.body?.getReader();
  if (!reader) {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onExternalAbort);
    throw new Error(`Model endpoint (${url}) returned an empty stream body.`);
  }

  const decoder = new TextDecoder("utf-8");
  let sseBuf = "";
  let content = "";
  let reasoning = "";
  let finishReason = null;
  let usage = null;
  const toolMap = new Map();

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      sseBuf += decoder.decode(value, { stream: true });
      const lines = sseBuf.split(/\r?\n/);
      sseBuf = lines.pop() ?? "";

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || !line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") continue;

        let chunk;
        try {
          chunk = JSON.parse(data);
        } catch {
          continue;
        }
        if (chunk.usage) usage = chunk.usage;
        const choice = chunk.choices?.[0];
        if (!choice) continue;
        if (choice.finish_reason) finishReason = choice.finish_reason;
        const delta = choice.delta || {};

        if (typeof delta.reasoning_content === "string" && delta.reasoning_content) {
          reasoning += delta.reasoning_content;
          onReasoning(delta.reasoning_content);
        }
        if (typeof delta.content === "string" && delta.content) {
          content += delta.content;
          onContent(delta.content);
        }
        if (Array.isArray(delta.tool_calls)) {
          for (const tc of delta.tool_calls) {
            const idx = typeof tc.index === "number" ? tc.index : 0;
            const prev = toolMap.get(idx) || { id: "", name: "", arguments: "" };
            if (tc.id) prev.id = tc.id;
            if (tc.function?.name) prev.name += tc.function.name;
            if (tc.function?.arguments) prev.arguments += tc.function.arguments;
            toolMap.set(idx, prev);
            onToolDelta({ index: idx, name: prev.name, delta: tc.function?.arguments || "" });
          }
        }
      }
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onExternalAbort);
  }

  let toolCalls = finalizeToolCalls(toolMap);
  if (toolCalls.length === 0 && (content.includes("<ctrl3>") || content.includes("<ctrl1>"))) {
    const parsed = parseErgoControlTokens(content);
    content = parsed.content;
    if (parsed.reasoning) reasoning = reasoning ? `${reasoning}\n${parsed.reasoning}` : parsed.reasoning;
    toolCalls = parsed.toolCalls;
  }

  return {
    content,
    reasoning,
    toolCalls,
    finishReason: finishReason || "stop",
    usage,
  };
}
