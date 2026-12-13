import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { initExistingProject, initProject, TEMPLATES } from "./init.mjs";
import { startPreview } from "./preview.mjs";
import { publishGame } from "./publish.mjs";
import { listStudioGames, uploadBuild } from "./upload.mjs";
import { formatValidationReport, validateBuild } from "./validate.mjs";

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--no-")) {
      flags[arg.slice(5)] = false;
    } else if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith("--")) {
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

function parseBoolFlag(value) {
  if (value === undefined) return undefined;
  if (typeof value === "boolean") return value;
  const s = String(value).trim().toLowerCase();
  if (s === "true" || s === "1" || s === "yes") return true;
  if (s === "false" || s === "0" || s === "no") return false;
  throw new Error(`Expected true or false, got "${value}".`);
}

function printHelp() {
  console.log(`Glint CLI (@foundry-ykims/foundry)

Usage (via npx @foundry-ykims/foundry glint ... or global \`glint ...\`):
  foundry glint init [template|dir] [dir]   Initialize an existing game folder (creates glint.json)
                                            or scaffold a starter game/adapter
                                            Templates: vanilla-ts, phaser, threejs, kaplay,
                                                       multiplayer-ts, godot, unity
  foundry glint preview [dir] [options]     Start Local Glint Emulator + Multi-Player Room Lab
      --port <port>                         Emulator shell port (default: 4173)
      --players <n>                         Initial multiplayer panes (1-4, default: 1)
      --advanced                            Force COOP/COEP cross-origin isolation headers
  foundry glint validate [dir|zip] [--json] Run Glint certification checks & Performance Score
  foundry glint games [--token <fdy_...>] [--api <url>] [--json]
                                            List the games in your Glint Studio account
  foundry glint publish [dir|zip] [options] Create or update a Glint Studio game, upload cover/screenshots, and push a build
      --inspect                             Inspect project manifest, build target, candidate images, and Studio games (no changes)
      --interactive                         Prompt interactively for title, version, metadata, and cover image
      --create                              Create a new Glint Studio draft game
      --game <id|slug>                      Update an existing Glint Studio game
      --title <title>                       Game title (also synced into glint.json)
      --version <semver>                    Game version like 1.0.0 (synced into glint.json)
      --slug <slug>                         URL slug (3-48 lowercase letters, digits, single hyphens)
      --description <text>                  About text (at least 20 chars required to publish)
      --genres <g1,g2>                      1-3 genres (comma-separated)
      --controls <c1,c2>                    keyboard, gamepad, touch (comma-separated)
      --orientation <mode>                  landscape, portrait, or any
      --mobile-optimized <true|false>       Tag game as Optimized for Mobile (still playable on desktop)
      --price <free|4.99|cents>             free or one-time price (min $0.50)
      --cover <file>                        16:10 cover image (>= 640x400, PNG/JPEG/WebP/GIF)
      --skip-cover                          Skip cover upload (upload manually later in Glint Studio)
      --screenshots <f1,f2,...>             Up to 8 screenshot image files (comma-separated)
      --notes <text>                        Patch / update notes ("What's new")
      --content-changed <true|false>        Required when replacing a build on an already-rated game
      --slot <build|demo>                   Target slot (default: build)
      --no-wait                             Return after upload completes without waiting for inspection
      --token <fdy_...>                     Foundry personal token (or FOUNDRY_API_TOKEN env var)
      --api <url>                           API base URL (default: https://api.joinfoundry.xyz)
      --json                                Output machine-readable JSON for scripts and AI agents
  foundry glint upload [dir|zip] --game <id|slug> [--token <fdy_...>] [--slot build|demo] [--notes <text>] [--content-changed <true|false>] [--no-wait] [--json]

Tip: Run \`npx @foundry-ykims/foundry\` for the interactive modular setup wizard.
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
    const first = positional[0];
    const second = positional[1];
    if (!first) {
      if (existsSync(resolve(".", "index.html")) || existsSync(resolve(".", "package.json"))) {
        await initExistingProject(".");
      } else {
        await initProject("vanilla-ts", ".");
      }
      return;
    }
    if (!second && !TEMPLATES[first]) {
      if (existsSync(resolve(first, "index.html")) || existsSync(resolve(first, "package.json"))) {
        await initExistingProject(first);
      } else {
        await initProject("vanilla-ts", first);
      }
      return;
    }
    const template = first;
    const targetDir = second || ".";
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

  if (command === "games") {
    const token = String(flags.token || process.env.FOUNDRY_API_TOKEN || "");
    const apiBase = String(flags.api || "https://api.joinfoundry.xyz");
    const listed = await listStudioGames({ token, apiBase });
    if (flags.json) {
      console.log(JSON.stringify(listed, null, 2));
    } else if (!listed.items?.length) {
      console.log("No Glint games yet. Run `npx @foundry-ykims/foundry glint publish --create` to upload your first game.");
    } else {
      for (const game of listed.items) {
        const status = game.build ? `${game.state}, build ready` : `${game.state}, no build`;
        console.log(`${game.title} (${game.slug}) [${game.id}] - ${status}`);
        console.log(`  Studio: ${game.studioUrl}`);
      }
    }
    return;
  }

  if (command === "publish") {
    const target = positional[0] || ".";
    await publishGame({
      target,
      projectDir: flags["project-dir"] ? String(flags["project-dir"]) : ".",
      inspect: !!flags.inspect,
      interactive: !!flags.interactive,
      create: !!flags.create,
      gameId: flags.game ? String(flags.game) : "",
      title: flags.title !== undefined ? String(flags.title) : undefined,
      version: flags.version !== undefined ? String(flags.version) : undefined,
      slug: flags.slug !== undefined ? String(flags.slug) : undefined,
      description: flags.description !== undefined ? String(flags.description) : undefined,
      genres: flags.genres !== undefined ? String(flags.genres) : undefined,
      controls: flags.controls !== undefined ? String(flags.controls) : undefined,
      orientation: flags.orientation !== undefined ? String(flags.orientation) : undefined,
      mobileOptimized: parseBoolFlag(flags["mobile-optimized"]),
      price: flags.price !== undefined ? String(flags.price) : undefined,
      cover: flags.cover !== undefined ? String(flags.cover) : undefined,
      skipCover: !!flags["skip-cover"],
      screenshots: flags.screenshots !== undefined ? String(flags.screenshots) : undefined,
      notes: flags.notes !== undefined ? String(flags.notes) : undefined,
      contentChanged: parseBoolFlag(flags["content-changed"]),
      slot: flags.slot === "demo" ? "demo" : "build",
      wait: flags.wait !== false,
      token: String(flags.token || process.env.FOUNDRY_API_TOKEN || ""),
      apiBase: String(flags.api || "https://api.joinfoundry.xyz"),
      json: !!flags.json,
    });
    return;
  }

  if (command === "upload") {
    const target = positional[0] || ".";
    const result = await uploadBuild({
      target,
      gameId: String(flags.game || ""),
      token: String(flags.token || process.env.FOUNDRY_API_TOKEN || ""),
      slot: flags.slot === "demo" ? "demo" : "build",
      notes: flags.notes !== undefined ? String(flags.notes) : undefined,
      contentChanged: parseBoolFlag(flags["content-changed"]),
      wait: flags.wait !== false,
      apiBase: String(flags.api || "https://api.joinfoundry.xyz"),
      quiet: !!flags.json,
    });
    if (flags.json) {
      console.log(JSON.stringify(result, null, 2));
    }
    return;
  }

  console.error(`Unknown command: ${command}\n`);
  printHelp();
  process.exitCode = 1;
}
