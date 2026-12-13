import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

export const FOUNDRY_PUBLIC_MCP_URL = "https://api.joinfoundry.xyz/mcp/public";
export const FOUNDRY_MEMBER_MCP_URL = "https://api.joinfoundry.xyz/mcp";

export function buildMcpServersConfig() {
  return {
    "foundry-public": {
      type: "http",
      url: FOUNDRY_PUBLIC_MCP_URL,
    },
    foundry: {
      type: "http",
      url: FOUNDRY_MEMBER_MCP_URL,
    },
  };
}

export function buildMcpJsonObject() {
  return {
    mcpServers: buildMcpServersConfig(),
  };
}

export function mergeMcpConfig(existing) {
  const base = existing && typeof existing === "object" && !Array.isArray(existing) ? existing : {};
  const existingServers =
    base.mcpServers && typeof base.mcpServers === "object" && !Array.isArray(base.mcpServers)
      ? base.mcpServers
      : {};
  return {
    ...base,
    mcpServers: {
      ...existingServers,
      ...buildMcpServersConfig(),
    },
  };
}

export function writeMcpConfig(targetDir = ".") {
  const dir = resolve(targetDir || ".");
  const filePath = join(dir, ".mcp.json");
  const existed = existsSync(filePath);
  let existing = null;

  if (existed) {
    const raw = readFileSync(filePath, "utf8").trim();
    if (raw) {
      try {
        existing = JSON.parse(raw);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(`Existing .mcp.json at ${filePath} contains invalid JSON (${msg}); refusing to overwrite.`);
      }
      if (!existing || typeof existing !== "object" || Array.isArray(existing)) {
        throw new Error(`Existing .mcp.json at ${filePath} must be a JSON object; refusing to overwrite.`);
      }
    }
  }

  const merged = mergeMcpConfig(existing);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, `${JSON.stringify(merged, null, 2)}\n`, "utf8");

  return {
    filePath,
    created: !existed,
    merged,
    servers: Object.keys(buildMcpServersConfig()),
  };
}

export function formatMcpOutput({ wrote = false, filePath = null, created = false } = {}) {
  const snippet = JSON.stringify(buildMcpJsonObject(), null, 2);
  const lines = [];
  if (wrote && filePath) {
    lines.push(`${created ? "Created" : "Updated"} ${filePath} with Foundry MCP servers (existing entries preserved).`);
  } else {
    lines.push("Foundry Remote MCP Server configuration (.mcp.json):");
  }
  lines.push("");
  lines.push(snippet);
  lines.push("");
  lines.push("Endpoints:");
  lines.push(`  Public (no auth, 13 tools):  ${FOUNDRY_PUBLIC_MCP_URL}`);
  lines.push(`  Member (OAuth / token):      ${FOUNDRY_MEMBER_MCP_URL}`);
  lines.push("");
  lines.push("Claude Code one-line setup:");
  lines.push(`  claude mcp add --transport http foundry-public ${FOUNDRY_PUBLIC_MCP_URL}`);
  lines.push(`  claude mcp add --transport http foundry ${FOUNDRY_MEMBER_MCP_URL}`);
  if (!wrote) {
    lines.push("");
    lines.push("Write or merge this into ./.mcp.json:");
    lines.push("  npx @foundry-ykims/foundry mcp --write");
  }
  return lines.join("\n");
}
