---
title: "Connect an AI Client"
description: "Set up Claude, ChatGPT, Claude Code, Codex or Cursor with Foundry's MCP server, or connect any other MCP client with a personal token."
keywords: [connector, custom connector, mcp.json, claude mcp add, codex mcp add, bearer token, setup, install, fdy_]
---

Every app connects to the same address and signs in with your Foundry account, where you choose which areas it can read and change. For copy-paste client presets and guided setup, you can also open the [Foundry MCP quickstart](/mcp).

## The Address

For your own account, signed in:

```text
https://api.joinfoundry.xyz/mcp
```

For the public tools only, with no sign-in:

```text
https://api.joinfoundry.xyz/mcp/public
```

Add the public address the same way as below, without the sign-in step. The difference between the two is in [Foundry MCP Overview](/help/developers/mcp#endpoints).

## Claude

In **Claude.ai** or **Claude Desktop**:

1. Open **Plugins** > **Add** > **Add custom connector**.
2. Set the **Name** to `Foundry`, paste `https://api.joinfoundry.xyz/mcp` (or `https://api.joinfoundry.xyz/mcp/public` for public tools only), and select **Add**.
3. Select **Connect** to open Foundry in your browser, sign in, and choose which areas Claude may access.
4. Enable the Foundry connector in your chat tools menu.

## ChatGPT

1. Open **Settings** > **Apps & Connectors** > **Advanced** and enable **Developer mode**.
2. Open **Settings** > **Connectors** > **Create**.
3. Paste `https://api.joinfoundry.xyz/mcp` and select **OAuth** (or paste `https://api.joinfoundry.xyz/mcp/public` and select **No authentication**).
4. Complete the Foundry sign-in and consent prompt to choose what ChatGPT may access.

## Claude Code, Codex and Cursor

- **Project `.mcp.json` shortcut:** Run `npx @foundry-ykims/foundry mcp --write` in your project folder to create or merge `.mcp.json` with both `foundry-public` and `foundry` (existing servers are preserved).
- **Claude Code:** Run the first command to add Foundry, then `claude mcp login foundry` (or run `/mcp` inside a Claude Code session to authenticate and check server status).
- **Codex:** Run the first command to add Foundry, then the second to sign in.
- **Cursor:** Add the snippet below to `~/.cursor/mcp.json` (global) or `.cursor/mcp.json` (project), or configure it in **Settings** > **Tools & MCP** > **New MCP Server**, then sign in when Cursor prompts you.

```bash tab="Project .mcp.json"
npx @foundry-ykims/foundry mcp --write
```

```bash tab="Claude Code"
claude mcp add --transport http foundry https://api.joinfoundry.xyz/mcp
claude mcp login foundry
```

```bash tab="Codex"
codex mcp add foundry --url https://api.joinfoundry.xyz/mcp
codex mcp login foundry
```

```json tab="Cursor"
{
  "mcpServers": {
    "foundry": {
      "url": "https://api.joinfoundry.xyz/mcp"
    }
  }
}
```

Signing in opens Foundry's consent page, where you choose Read and Write for each area and select **Allow**. What the page shows is in [Foundry MCP Overview](/help/developers/mcp#connect-an-app-with-oauth).

Any other MCP client that supports MCP's OAuth sign-in connects the same way: give it the address, and it finds Foundry's sign-in from the server's `401` response.

## Personal Tokens & Kill-Switch

Use a personal token for any other MCP client, CLI publishing, or if you'd rather not sign in from the app.

1. Open **AI agents & MCP** ([/workspace/agents](/workspace/agents)), stay on the **Tokens & MCP** tab, and find **Personal Tokens & Kill-Switch**.
2. If Foundry asks you to confirm your sign-in, enter your current password or the code sent to your email and select **Confirm Sign-In**, or select **Confirm with Google** or **Confirm with GitHub**. Foundry asks when your last sign-in confirmation is more than five minutes old, because a token keeps working after you close the browser.
3. Enter a **Token Name** and check Read, Write or both for each area under **Permissions**.
4. Optionally set guardrails for the token: a **Daily Write Hard Cap** (`1` to `10,000` writes per 24 hours) and **Restrict to Specific Projects** (up to 25 project IDs).
5. Select **Create Token**, then **Copy Token**. The token is shown only once.

After you create a token, settings shows these same commands with your token filled in. Replace `YOUR_TOKEN` with your token. For Codex and Cursor, put the token in the `FOUNDRY_TOKEN` environment variable instead of the config.

```bash tab="Claude Code"
claude mcp add --transport http foundry https://api.joinfoundry.xyz/mcp --header "Authorization: Bearer YOUR_TOKEN"
```

```bash tab="Codex"
codex mcp add foundry --url https://api.joinfoundry.xyz/mcp --bearer-token-env-var FOUNDRY_TOKEN
```

```json tab="Cursor"
{
  "mcpServers": {
    "foundry": {
      "url": "https://api.joinfoundry.xyz/mcp",
      "headers": {
        "Authorization": "Bearer ${env:FOUNDRY_TOKEN}"
      }
    }
  }
}
```

```text tab="Any MCP Client"
Authorization: Bearer YOUR_TOKEN
```

For any other client, add a Streamable HTTP server at `https://api.joinfoundry.xyz/mcp` and send that header with every request.

## Check the Connection

Once connected, the app lists Foundry's tools. It sees only the tools for the areas you allowed, and a missing tool usually means its area wasn't granted. A connection's areas can't be changed afterwards. To change them, disconnect the app and connect it again, or create a new token, with the areas you want. [Permissions and Scopes](/help/developers/mcp-permissions) shows which area each tool needs.

## Troubleshooting

| What you see | What it means |
| --- | --- |
| `401` "Sign in to Foundry or use a personal token." | The request had no credential. Sign in from the app, or add your token header. |
| `401` "This token or connection has ended. Sign in again or create a new personal token." | The token was revoked, the app was disconnected, the **Emergency Kill-Switch** (`Freeze All AI Agents`) is active, or a password, sign-in email or two-step sign-in change ended it. If your agents are frozen, open **AI agents & MCP** ([/workspace/agents](/workspace/agents)) and select **Unfreeze AI Agents**. |
| `403` "This origin is not allowed." | The request came from a web page on another site. Call the server from an MCP client instead. |
| `405` Method Not Allowed | The client sent `GET` or `DELETE` to `/mcp` or `/mcp/public`. Foundry uses stateless Streamable HTTP over `POST`; update your client or configure it for Streamable HTTP. |
| `429` "Too many requests. Try again in a minute." | The connection made more than 120 calls in a minute. |
| "This token or app has made too many changes in the last minute. Try again shortly." | The credential hit the 30 write calls per minute burst limit. Wait a minute before sending more write tool calls. |
| "Daily write kill-switch reached (... writes/24h on this token)." | The personal token reached its configured **Daily Write Hard Cap** for the rolling 24-hour window. Wait for the window to clear or create a new token with a higher cap in **AI agents & MCP**. |
| `503` "Sign-in for AI apps is temporarily unavailable. Try again shortly." | Foundry couldn't check an app's sign-in. Personal tokens keep working. |
| "Review and accept the updated Terms of Service on Foundry before publishing" | Publishing needs your agreement to the current Terms, which only you can give on Foundry. |
