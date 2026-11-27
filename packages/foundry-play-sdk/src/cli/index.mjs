import { initProject } from "./init.mjs";
import { startPreview } from "./preview.mjs";
import { uploadBuild } from "./upload.mjs";
import { formatValidationReport, validateBuild } from "./validate.mjs";

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const [key, inline] = arg.slice(2).split("=");
      if (inline !== undefined) {
        flags[key] = inline;
      } else if (argv[i + 1] && !argv[i + 1].startsWith("--")) {
        flags[key] = argv[++i];
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function printHelp() {
  console.log(`Foundry Play CLI (@foundry-play/sdk)

Usage:
  foundry-play init [template] [dir]       Scaffold a starter game or engine adapter
                                           Templates: vanilla-ts, phaser, threejs, kaplay,
                                                      multiplayer-ts, godot, unity
  foundry-play preview [dir] [options]     Start Local Foundry Play Emulator + Multi-Player Room Lab
      --port <port>                        Emulator shell port (default: 4173)
      --players <n>                        Initial multiplayer panes (1-4, default: 1)
      --advanced                           Force COOP/COEP cross-origin isolation headers
  foundry-play validate [dir|zip] [--json] Run Foundry Play certification checks & Performance Score
  foundry-play upload [dir|zip] --game <id> --token <fdy_...> [--slot build|demo] [--api <url>]
`);
}

export async function main(argv) {
  const [command, ...rest] = argv;
  if (!command || command === "help" || command === "--help" || command === "-h") {
    printHelp();
    return;
  }
  const { positional, flags } = parseArgs(rest);

  if (command === "init") {
    const template = positional[0] || "vanilla-ts";
    const targetDir = positional[1] || ".";
    await initProject(template, targetDir);
    return;
  }

  if (command === "validate") {
    const target = positional[0] || ".";
    const report = validateBuild(target);
    if (flags.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(formatValidationReport(report));
    }
    if (!report.ok) process.exitCode = 1;
    return;
  }

  if (command === "preview") {
    const dir = positional[0] || ".";
    await startPreview({
      dir,
      port: Number(flags.port || 4173),
      players: Math.max(1, Math.min(4, Number(flags.players || 1))),
      advanced: !!flags.advanced,
    });
    return;
  }

  if (command === "upload") {
    const target = positional[0] || ".";
    await uploadBuild({
      target,
      gameId: String(flags.game || ""),
      token: String(flags.token || process.env.FOUNDRY_API_TOKEN || ""),
      slot: flags.slot === "demo" ? "demo" : "build",
      apiBase: String(flags.api || "https://api.joinfoundry.xyz"),
    });
    return;
  }

  console.error(`Unknown command: ${command}\n`);
  printHelp();
  process.exitCode = 1;
}
