import { readFileSync } from "node:fs";
import { main as glintMain } from "./index.mjs";
import { buildMcpJsonObject, formatMcpOutput, writeMcpConfig } from "./mcp.mjs";
import { playtestMain } from "./playtest/terminal.mjs";
import { runWizard } from "./wizard.mjs";

const PKG = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
const GLINT_SUBCOMMANDS = new Set(["init", "preview", "validate", "games", "publish", "upload"]);

export const PACKAGE_NAME = PKG.name;
export const PACKAGE_VERSION = PKG.version;

const BOOLEAN_FLAGS = new Set(["dry-run", "write", "write-mcp", "json", "help", "version"]);

function parseSimpleFlags(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h") {
      flags.help = true;
    } else if (arg === "-v") {
      flags.version = true;
    } else if (arg.startsWith("--no-")) {
      flags[arg.slice(5)] = false;
    } else if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (!BOOLEAN_FLAGS.has(key) && next !== undefined && !next.startsWith("-")) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

export function formatFoundryHelp() {
  return `Foundry CLI (${PACKAGE_NAME} v${PACKAGE_VERSION})

Interactive modular setup:
  npx ${PACKAGE_NAME}                      Launch interactive module setup wizard
  foundry setup [--dry-run]                Launch interactive setup (or preview actions)
  foundry install [--dry-run]              Alias for foundry setup

Commands:
  foundry glint <subcmd> [options]         Glint browser game tools:
                                             init, preview, validate, games, publish, upload
  foundry playtest [subcmd] [options]      Interactive Player 0 playtester terminal & CLI:
                                             init, adapter, verify, run, runs, compare, tools
  foundry mcp [--write] [--dir <path>]     Show or write .mcp.json for Foundry MCP servers
  foundry help, --help, -h                 Show this help message
  foundry --version, -v                    Print CLI version

Available modules:
  glint        Glint SDK & CLI (< 7 KB runtime, Local Emulator, validator, publisher)
  mcp          Foundry MCP Server (api.joinfoundry.xyz/mcp/public & /mcp)
  playtest     Foundry Playtester (Player 0 interactive terminal, adapters & 24h reports)
  courses      Courses & Learning [coming soon]
  marketplace  Marketplace & License API [coming soon]

Quick examples:
  npx ${PACKAGE_NAME}
  npx ${PACKAGE_NAME} playtest
  npx ${PACKAGE_NAME} glint init vanilla-ts my-game
  npx ${PACKAGE_NAME} glint preview my-game --players 2
  npx ${PACKAGE_NAME} glint validate my-game
  npx ${PACKAGE_NAME} glint publish my-game --inspect
  npx ${PACKAGE_NAME} mcp --write

Direct shortcut (when installed locally or globally):
  glint validate .
`;
}

export async function main(argv = []) {
  const [command, ...rest] = argv;

  if (command === "-v" || command === "--version" || command === "version") {
    console.log(`${PACKAGE_NAME} v${PACKAGE_VERSION}`);
    return;
  }

  if (command === "help" || command === "--help" || command === "-h") {
    console.log(formatFoundryHelp());
    return;
  }

  if (!command || command === "setup" || command === "install" || command.startsWith("--")) {
    const wizardArgs = !command || command === "setup" || command === "install" ? rest : argv;
    const { flags } = parseSimpleFlags(wizardArgs);
    if (flags.help) {
      console.log(formatFoundryHelp());
      return;
    }
    if (flags.version) {
      console.log(`${PACKAGE_NAME} v${PACKAGE_VERSION}`);
      return;
    }
    await runWizard({
      dryRun: !!flags["dry-run"],
      modules: typeof flags.modules === "string" ? flags.modules.split(",").map(s => s.trim()).filter(Boolean) : undefined,
      scope: typeof flags.scope === "string" ? flags.scope.trim() : undefined,
      engine: typeof flags.engine === "string" ? flags.engine.trim() : undefined,
      targetDir: typeof flags.dir === "string" ? flags.dir.trim() : undefined,
      writeGlobalMcp: flags["write-mcp"] === true,
    });
    return;
  }

  if (command === "glint") {
    await glintMain(rest);
    return;
  }

  if (command === "playtest") {
    await playtestMain(rest);
    return;
  }

  if (command === "mcp") {
    const { positional, flags } = parseSimpleFlags(rest);
    if (flags.help) {
      console.log(`Foundry MCP Setup (${PACKAGE_NAME} v${PACKAGE_VERSION})

Usage:
  foundry mcp                Print Foundry .mcp.json configuration snippet
  foundry mcp --write        Write or merge Foundry MCP servers into ./.mcp.json
  foundry mcp --write --dir <path>
  foundry mcp --json         Output machine-readable JSON
`);
      return;
    }
    const targetDir = typeof flags.dir === "string" ? flags.dir : positional[0] || ".";
    if (flags.write) {
      const result = writeMcpConfig(targetDir);
      if (flags.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(formatMcpOutput({ wrote: true, filePath: result.filePath, created: result.created }));
      }
      return;
    }
    if (flags.json) {
      console.log(JSON.stringify(buildMcpJsonObject(), null, 2));
    } else {
      console.log(formatMcpOutput({ wrote: false }));
    }
    return;
  }

  if (GLINT_SUBCOMMANDS.has(command)) {
    console.error(`Unknown foundry command "${command}". Did you mean: npx ${PACKAGE_NAME} glint ${command} ${rest.join(" ")}`.trim());
  } else {
    console.error(`Unknown foundry command: ${command}\n`);
    console.log(formatFoundryHelp());
  }
  process.exitCode = 1;
}
