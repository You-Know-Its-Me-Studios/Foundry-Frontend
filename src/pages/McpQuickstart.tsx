import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  GameController,
  Kanban,
  LockSimple,
  ShieldCheck,
  Storefront,
  Terminal
} from "@/components/icons";
import { usePerson } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { FoundryFooter } from "../components/FoundryFooter";
import { PageFrame } from "../components/PageFrame";
import { PageHead } from "../components/ui";
import "./agent-settings.css";
import "../styles/toolkit-primitives.css";

const PUBLIC_MCP_URL = "https://api.joinfoundry.xyz/mcp/public";
const MEMBER_MCP_URL = "https://api.joinfoundry.xyz/mcp";

type ClientTab = "claude-code" | "codex" | "cursor" | "claude" | "chatgpt";

const CLIENTS: Array<{ id: ClientTab; label: string }> = [
  { id: "claude-code", label: "Claude Code" },
  { id: "codex", label: "Codex" },
  { id: "cursor", label: "Cursor" },
  { id: "claude", label: "Claude.ai" },
  { id: "chatgpt", label: "ChatGPT" }
];

const PUBLIC_TOOLS: Array<{ group: string; tools: Array<{ name: string; summary: string }> }> = [
  {
    group: "Marketplace & Learning (5 tools)",
    tools: [
      {
        name: "foundry_search_marketplace",
        summary: "Search inspected indie dev tools, Claude Code skills, Codex hooks, and game kits."
      },
      {
        name: "foundry_get_product",
        summary: "Inspect pricing, licenses, releases, Package X-Ray summary, SHA-256 hashes, and publisher trust."
      },
      {
        name: "foundry_get_store",
        summary: "Read a public creator storefront and its published catalog."
      },
      {
        name: "foundry_search_courses",
        summary: "Find free and paid indie dev courses by topic and difficulty."
      },
      {
        name: "foundry_get_course",
        summary: "Read a course overview, sections, and lesson outline."
      }
    ]
  },
  {
    group: "Projects, People & Alloy Pulse (4 tools)",
    tools: [
      {
        name: "foundry_search_projects",
        summary: "Discover public indie software and game projects plus open collaborator roles."
      },
      {
        name: "foundry_get_profile",
        summary: "Read a builder's public profile, skills, availability, and Proofline record."
      },
      {
        name: "foundry_read_public_home_feed",
        summary: "Browse the public Alloy Pulse devlog and showcase feed by tag or query."
      },
      {
        name: "foundry_get_post",
        summary: "Read an Alloy Pulse post and its public reply thread."
      }
    ]
  },
  {
    group: "Glint Browser Game SDK (4 tools)",
    tools: [
      {
        name: "glint_sdk_rules",
        summary: "Fetch live Glint sandbox CSP rules, boot budgets, Brotli packaging, and glint.json v1 schema."
      },
      {
        name: "glint_sdk_api",
        summary: "Get exact TypeScript signatures for saves, achievements, leaderboards, and multiplayer rooms."
      },
      {
        name: "glint_sdk_engine_guide",
        summary: "Get setup and export guides for Vanilla TS, Phaser, Three.js, PixiJS, Kaplay, Godot, Unity, and WASM."
      },
      {
        name: "glint_sdk_diagnose",
        summary: "Explain any validation code from glint validate and return the exact approved fix."
      }
    ]
  }
];

const MEMBER_TOOL_AREAS = [
  {
    title: "Alloy Hubs & Hive Coordination",
    Icon: Kanban,
    summary:
      "Read live project decisions, open Kanban cards, and Workbench feedback with foundry_get_hub_context and foundry_get_task_brief. Prevent multi-agent collisions with foundry_check_scope_locks and foundry_claim_task_scope, and leave handoffs via foundry_post_session_capsule."
  },
  {
    title: "Glint Game Studio & Publishing",
    Icon: GameController,
    summary:
      "List drafts, configure achievements and leaderboards, and update game metadata with glint_list_my_games, glint_create_game, glint_update_game, glint_upsert_achievement, and glint_upsert_leaderboard alongside the @joinfoundry/glint-sdk CLI."
  },
  {
    title: "Marketplace Storefront & Releases",
    Icon: Storefront,
    summary:
      "Inspect your storefront products, manage releases and changelogs, check buyer support tickets, and keep docs synced directly from your coding agent with per-area read/write permissions."
  },
  {
    title: "Projects, Learning & Inbox",
    Icon: Terminal,
    summary:
      "Create and update project milestones and open roles, inspect enrolled courses and lessons, publish Alloy Pulse progress updates, and triage your Foundry Inbox."
  }
];

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <button
      type="button"
      className={`agent-copy-btn${state === "copied" ? " is-copied" : ""}`}
      aria-label={state === "copied" ? "Copied" : label}
      onClick={() =>
        void navigator.clipboard.writeText(text).then(
          () => {
            setState("copied");
            window.setTimeout(() => setState("idle"), 2000);
          },
          () => setState("failed")
        )
      }
    >
      {state === "copied" ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      <span>{state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : label}</span>
    </button>
  );
}

function CodeBlock({ text, caption, label = "Copy" }: { text: string; caption: string; label?: string }) {
  return (
    <div className="agent-snippet">
      <div className="agent-snippet-head">
        <span className="agent-snippet-caption">{caption}</span>
        <CopyButton text={text} label={label} />
      </div>
      <pre>
        <code>{text}</code>
      </pre>
    </div>
  );
}

export function McpQuickstart() {
  const person = usePerson();
  const [client, setClient] = useState<ClientTab>("claude-code");
  const [authMode, setAuthMode] = useState<"public" | "member">("public");

  useEffect(() => {
    document.title = "Foundry Remote MCP Server Quickstart · Foundry";
  }, []);

  const activeUrl = authMode === "public" ? PUBLIC_MCP_URL : MEMBER_MCP_URL;
  const serverKey = authMode === "public" ? "foundry-public" : "foundry";
  const cursorConfig = JSON.stringify(
    {
      mcpServers: {
        [serverKey]: {
          url: activeUrl
        }
      }
    },
    null,
    2
  );

  return (
    <PageFrame>
      <div className="studio-toolkit-root">
        <PageHead
          eyebrow="Remote MCP Server · Streamable HTTP"
          title="Connect Your Coding Agent to Foundry"
          body="One remote MCP server for Claude Code, Codex, Cursor, Claude.ai, and ChatGPT. Start with 13 zero-auth tools in 10 seconds, or sign in with OAuth on a free Foundry account to unlock 50+ workspace, Glint SDK, and Marketplace tools."
          actions={
            <div className="toolkit-actions">
              <Link className="button" to={person ? "/workspace/agents" : "/register?next=/workspace/agents"}>
                {person ? "Manage AI Agents & Tokens" : "Create Free Account for Full MCP"}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link className="button subtle" to="/try/package-xray">
                <ShieldCheck size={16} aria-hidden="true" />
                Try Package X-Ray Scanner
              </Link>
            </div>
          }
        />

        <section className="toolkit-card" aria-labelledby="mcp-setup-heading">
          <div className="toolkit-card-head">
            <div>
              <h2 id="mcp-setup-heading">1-Click Setup by Client</h2>
              <p className="toolkit-card-sub">
                Choose zero-auth public access to test immediately, or full OAuth access to connect your free Foundry account.
              </p>
            </div>
            <div className="toolkit-actions" role="group" aria-label="Choose MCP endpoint mode">
              <button
                type="button"
                className={authMode === "public" ? "button small" : "button subtle small"}
                aria-pressed={authMode === "public"}
                onClick={() => setAuthMode("public")}
              >
                Zero-Auth Public (13 tools)
              </button>
              <button
                type="button"
                className={authMode === "member" ? "button small" : "button subtle small"}
                aria-pressed={authMode === "member"}
                onClick={() => setAuthMode("member")}
              >
                Free Member OAuth (50+ tools)
              </button>
            </div>
          </div>

          <div className="agent-endpoint-block">
            <span className="agent-endpoint-label">
              {authMode === "public"
                ? "Zero-Auth Public MCP URL (no account or API key required)"
                : "Member OAuth MCP URL (free Foundry account with scoped permissions)"}
            </span>
            <div className="agent-snippet agent-snippet-inline">
              <code>{activeUrl}</code>
              <CopyButton text={activeUrl} label="Copy URL" />
            </div>
          </div>

          <div className="agent-client-tabs" role="tablist" aria-label="Choose your AI coding client">
            {CLIENTS.map(item => (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`mcp-tab-${item.id}`}
                aria-selected={client === item.id}
                aria-controls={`mcp-panel-${item.id}`}
                className={client === item.id ? "is-active" : undefined}
                onClick={() => setClient(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div
            className="agent-client-panel"
            role="tabpanel"
            id={`mcp-panel-${client}`}
            aria-labelledby={`mcp-tab-${client}`}
          >
            {client === "claude-code" && (
              <ol className="agent-steps">
                <li>
                  <span className="agent-step-num" aria-hidden="true">1</span>
                  <div className="agent-step-body">
                    <strong>Add Foundry in your terminal</strong>
                    <p className="muted">
                      {authMode === "public"
                        ? "Run this single command to connect the zero-auth public endpoint immediately:"
                        : "Add Foundry's OAuth MCP endpoint to Claude Code:"}
                    </p>
                    <CodeBlock
                      text={`claude mcp add --transport http ${serverKey} ${activeUrl}`}
                      caption="Terminal"
                    />
                  </div>
                </li>
                {authMode === "member" ? (
                  <li>
                    <span className="agent-step-num" aria-hidden="true">2</span>
                    <div className="agent-step-body">
                      <strong>Sign in with OAuth and select scopes</strong>
                      <p className="muted">
                        Run the login command below (or run <code>/mcp</code> inside Claude Code) and choose read or write permissions area by area in your browser:
                      </p>
                      <CodeBlock text="claude mcp login foundry" caption="Terminal" />
                    </div>
                  </li>
                ) : (
                  <li>
                    <span className="agent-step-num" aria-hidden="true">2</span>
                    <div className="agent-step-body">
                      <strong>Try a prompt right away</strong>
                      <p className="muted">
                        Ask Claude Code: <code>Search Foundry Marketplace for free coding assistant tools and show their Package X-Ray status</code> or <code>Load glint_sdk_rules and scaffold a Phaser browser game</code>.
                      </p>
                    </div>
                  </li>
                )}
              </ol>
            )}

            {client === "codex" && (
              <ol className="agent-steps">
                <li>
                  <span className="agent-step-num" aria-hidden="true">1</span>
                  <div className="agent-step-body">
                    <strong>Register Foundry in Codex</strong>
                    <p className="muted">Run this command in bash, PowerShell, or Terminal:</p>
                    <CodeBlock
                      text={`codex mcp add ${serverKey} --url ${activeUrl}`}
                      caption="Terminal"
                    />
                  </div>
                </li>
                {authMode === "member" && (
                  <li>
                    <span className="agent-step-num" aria-hidden="true">2</span>
                    <div className="agent-step-body">
                      <strong>Authorize with your free Foundry account</strong>
                      <p className="muted">Approve exact read and write permissions in your browser:</p>
                      <CodeBlock text="codex mcp login foundry" caption="Terminal" />
                    </div>
                  </li>
                )}
              </ol>
            )}

            {client === "cursor" && (
              <ol className="agent-steps">
                <li>
                  <span className="agent-step-num" aria-hidden="true">1</span>
                  <div className="agent-step-body">
                    <strong>Add Foundry to Cursor MCP config</strong>
                    <p className="muted">
                      Open <strong>Settings</strong> &rarr; <strong>Tools &amp; MCP</strong> &rarr;{" "}
                      <strong>New MCP Server</strong>, or paste into <code>~/.cursor/mcp.json</code> (global) or{" "}
                      <code>.cursor/mcp.json</code> (project):
                    </p>
                    <CodeBlock text={cursorConfig} caption="mcp.json" label="Copy JSON" />
                  </div>
                </li>
                <li>
                  <span className="agent-step-num" aria-hidden="true">2</span>
                  <div className="agent-step-body">
                    <strong>{authMode === "public" ? "Save and start querying" : "Save and sign in via OAuth"}</strong>
                    <p className="muted">
                      {authMode === "public"
                        ? "Cursor discovers all 13 public Foundry and Glint SDK tools automatically without any login prompt."
                        : "Click the Foundry connector in Cursor's MCP panel to sign in and choose area-by-area scopes."}
                    </p>
                  </div>
                </li>
              </ol>
            )}

            {client === "claude" && (
              <ol className="agent-steps">
                <li>
                  <span className="agent-step-num" aria-hidden="true">1</span>
                  <div className="agent-step-body">
                    <strong>Open Plugins in Claude.ai or Claude Desktop</strong>
                    <p className="muted">
                      Click <strong>Plugins</strong> in the left sidebar, then click <strong>Add</strong> &rarr;{" "}
                      <strong>Add custom connector</strong>.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="agent-step-num" aria-hidden="true">2</span>
                  <div className="agent-step-body">
                    <strong>Paste Foundry&apos;s Remote MCP Server URL</strong>
                    <p className="muted">
                      Set <strong>Name</strong> to <code>{authMode === "public" ? "Foundry Public" : "Foundry"}</code>,
                      paste <code>{activeUrl}</code> into <strong>Remote MCP server URL</strong>, and click <strong>Add</strong>.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="agent-step-num" aria-hidden="true">3</span>
                  <div className="agent-step-body">
                    <strong>Enable Foundry in chat</strong>
                    <p className="muted">
                      {authMode === "public"
                        ? "Toggle Foundry Public on from the chat tools menu to search inspected Marketplace items, projects, and Glint SDK docs."
                        : "Click Connect to approve OAuth permissions for your account, then toggle Foundry on from the chat tools menu."}
                    </p>
                  </div>
                </li>
              </ol>
            )}

            {client === "chatgpt" && (
              <ol className="agent-steps">
                <li>
                  <span className="agent-step-num" aria-hidden="true">1</span>
                  <div className="agent-step-body">
                    <strong>Enable Developer mode in ChatGPT</strong>
                    <p className="muted">
                      On <strong>chatgpt.com</strong>, open <strong>Settings</strong> &rarr;{" "}
                      <strong>Apps &amp; Connectors</strong> &rarr; <strong>Advanced</strong> and turn on{" "}
                      <strong>Developer mode</strong>.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="agent-step-num" aria-hidden="true">2</span>
                  <div className="agent-step-body">
                    <strong>Create the Foundry connector</strong>
                    <p className="muted">
                      Under <strong>Settings</strong> &rarr; <strong>Connectors</strong>, click <strong>Create</strong>.
                      Enter <code>{authMode === "public" ? "Foundry Public" : "Foundry"}</code>, paste{" "}
                      <code>{activeUrl}</code>, select{" "}
                      <strong>{authMode === "public" ? "No authentication" : "OAuth"}</strong>, and save.
                    </p>
                  </div>
                </li>
              </ol>
            )}
          </div>
        </section>

        <section className="toolkit-card" aria-labelledby="mcp-public-tools-heading">
          <div className="toolkit-card-head">
            <div>
              <h2 id="mcp-public-tools-heading">13 Zero-Auth Public Tools (/mcp/public)</h2>
              <p className="toolkit-card-sub">
                Works immediately with zero signup and zero API keys. Read-only access to the exact public data
                visible on Foundry and Glint.
              </p>
            </div>
          </div>
          <div className="toolkit-stack">
            {PUBLIC_TOOLS.map(section => (
              <div key={section.group} className="toolkit-doc-preview">
                <h3>{section.group}</h3>
                <div className="toolkit-list">
                  {section.tools.map(tool => (
                    <div key={tool.name} className="toolkit-row">
                      <div className="toolkit-row-main">
                        <code>{tool.name}</code>
                        <div className="small muted">{tool.summary}</div>
                      </div>
                      <span className="badge">Zero Auth</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="toolkit-card" aria-labelledby="mcp-member-tools-heading">
          <div className="toolkit-card-head">
            <div>
              <h2 id="mcp-member-tools-heading">50+ Free Member Tools (/mcp)</h2>
              <p className="toolkit-card-sub">
                Included free with any Foundry account. Optional Solo+ plans add Amity Studio Memory injection and
                AI release-note drafting without paywalling core agent workflows.
              </p>
            </div>
          </div>
          <div className="toolkit-grid-2">
            {MEMBER_TOOL_AREAS.map(({ title, Icon, summary }) => (
              <article key={title} className="toolkit-doc-preview">
                <h3 style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <Icon size={18} aria-hidden="true" />
                  {title}
                </h3>
                <p className="small muted" style={{ margin: 0, lineHeight: 1.55 }}>
                  {summary}
                </p>
              </article>
            ))}
          </div>

          <div className="toolkit-divider">
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
              <LockSimple size={20} aria-hidden="true" style={{ flex: "none", marginTop: 2 }} />
              <div style={{ display: "grid", gap: 4 }}>
                <strong>Hard Safety Boundaries Built In</strong>
                <p className="small muted" style={{ margin: 0, lineHeight: 1.55 }}>
                  Purchases, payouts, subscriptions, refunds, account deletion, security settings, and legal agreements
                  are never exposed to MCP agents. Create scoped <code>fdy_</code> personal tokens with project
                  allowlists, daily write hard caps, a full CSV audit log, and a 1-click Panic Kill-Switch in Account Settings.
                </p>
              </div>
            </div>
          </div>

          <div className="toolkit-actions">
            <Link className="button" to={person ? "/workspace/agents" : "/register?next=/workspace/agents"}>
              {person ? "Open AI Agents & Tokens" : "Create Free Account & Connect OAuth"}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="text-link" to="/help/developers/mcp">
              Read full MCP documentation <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link className="text-link" to="/help/developers/glint-sdk">
              Glint SDK CLI guide <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
      <FoundryFooter marketing />
    </PageFrame>
  );
}
