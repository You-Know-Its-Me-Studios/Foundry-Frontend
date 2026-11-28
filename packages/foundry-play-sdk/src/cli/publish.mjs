import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { scanProjectImages } from "./images.mjs";
import {
  createStudioGame,
  getStudioGame,
  listStudioGames,
  PLAY_CONTROLS,
  PLAY_GENRES,
  PLAY_ORIENTATIONS,
  updateStudioGame,
  uploadBuild,
  uploadStudioImage,
} from "./upload.mjs";
import { validateBuild } from "./validate.mjs";

const TOKEN_SETTINGS_URL = "https://joinfoundry.xyz/workspace/agents";
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

function readJsonSafe(filePath) {
  try {
    if (!existsSync(filePath)) return null;
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function detectBuildTarget(target, projectDir) {
  const abs = resolve(target);
  if (existsSync(abs)) {
    const st = statSync(abs);
    if (st.isFile() && abs.toLowerCase().endsWith(".zip")) {
      return { buildDir: abs, isZip: true, hasBuild: true };
    }
    if (st.isDirectory() && existsSync(join(abs, "index.html"))) {
      // If this looks like a Vite/source root with a built dist/ folder containing index.html, prefer dist/.
      const distIndex = join(abs, "dist", "index.html");
      const pkg = readJsonSafe(join(abs, "package.json"));
      const srcIndex = readFileSync(join(abs, "index.html"), "utf8");
      if (pkg && existsSync(distIndex) && /src="[^"]*\/src\/[^"]+\.tsx?"/i.test(srcIndex)) {
        return { buildDir: join(abs, "dist"), isZip: false, hasBuild: true };
      }
      return { buildDir: abs, isZip: false, hasBuild: true };
    }
  }
  for (const candidate of ["dist", "build", "out", "export", "web"]) {
    const dir = join(resolve(projectDir), candidate);
    if (existsSync(join(dir, "index.html"))) {
      return { buildDir: dir, isZip: false, hasBuild: true };
    }
  }
  return { buildDir: abs, isZip: false, hasBuild: false };
}

function findManifestPath(buildDir, projectDir, isZip) {
  if (!isZip && existsSync(join(buildDir, "foundry-play.json"))) return join(buildDir, "foundry-play.json");
  if (existsSync(join(resolve(projectDir), "public", "foundry-play.json"))) return join(resolve(projectDir), "public", "foundry-play.json");
  if (existsSync(join(resolve(projectDir), "foundry-play.json"))) return join(resolve(projectDir), "foundry-play.json");
  return null;
}

export function parsePriceToCents(raw) {
  if (raw === undefined || raw === null || raw === "") return undefined;
  const text = String(raw).trim().toLowerCase();
  if (text === "free" || text === "0" || text === "$0" || text === "$0.00") return 0;
  if (text.startsWith("$") || text.includes(".")) {
    const dollars = Number(text.replace(/^\$/, ""));
    if (!Number.isFinite(dollars) || dollars < 0) throw new Error(`Invalid price "${raw}". Use "free" or a dollar amount like 4.99.`);
    const cents = Math.round(dollars * 100);
    if (cents > 0 && cents < 50) throw new Error("Paid games on Foundry Play cost at least $0.50 (50 cents), or use free.");
    return cents;
  }
  const num = Number(text);
  if (!Number.isInteger(num) || num < 0) throw new Error(`Invalid price "${raw}". Use "free", a dollar amount like 4.99, or integer cents.`);
  if (num > 0 && num < 50) throw new Error("Paid games on Foundry Play cost at least $0.50 (50 cents), or use free.");
  return num;
}

function splitCsv(raw) {
  if (!raw) return undefined;
  if (Array.isArray(raw)) return raw.map(v => String(v).trim()).filter(Boolean);
  return String(raw)
    .split(",")
    .map(v => v.trim())
    .filter(Boolean);
}

/**
 * Inspect a game project before uploading so a coding agent (or interactive prompt) knows
 * what is already configured, which build folder and images exist, and which questions to ask.
 */
export async function inspectProjectForPublish({
  target = ".",
  projectDir,
  token = "",
  apiBase = "https://api.joinfoundry.xyz",
} = {}) {
  const initialRoot = resolve(projectDir || ".");
  const detected = detectBuildTarget(target, initialRoot);
  const root = projectDir ? resolve(projectDir) : detected.isZip ? dirname(detected.buildDir) : initialRoot;
  const manifestPath = findManifestPath(detected.buildDir, root, detected.isZip);
  const manifest = manifestPath ? readJsonSafe(manifestPath) : null;
  const packageJson = readJsonSafe(join(root, "package.json"));
  const candidateImages = scanProjectImages(root);
  const coverCandidates = candidateImages.filter(img => img.coverEligible);

  let validation = null;
  if (detected.hasBuild) {
    try {
      validation = validateBuild(detected.buildDir);
    } catch {
      validation = null;
    }
  }
  const effectiveManifest = manifest || validation?.manifest || null;

  let existingGames = null;
  let tokenError = null;
  if (token) {
    try {
      const listed = await listStudioGames({ token, apiBase });
      existingGames = (listed.items || []).map(g => ({
        id: g.id,
        slug: g.slug,
        title: g.title,
        state: g.state,
        revision: g.revision,
        hasCover: !!g.cover,
        hasBuild: !!g.build,
        studioUrl: g.studioUrl,
      }));
    } catch (error) {
      tokenError = error instanceof Error ? error.message : String(error);
    }
  }

  return {
    projectDir: root,
    buildTarget: detected.buildDir,
    isZip: detected.isZip,
    hasBuild: detected.hasBuild,
    manifestPath,
    manifest: effectiveManifest,
    suggestedTitle:
      effectiveManifest?.name ||
      packageJson?.name ||
      (detected.isZip ? basename(detected.buildDir).replace(/\.zip$/i, "") : basename(root)),
    suggestedVersion: effectiveManifest?.version || packageJson?.version || "1.0.0",
    validation: validation
      ? {
          ok: validation.ok,
          loadsFast: validation.loadsFast,
          performanceScore: validation.performanceScore,
          errorCount: validation.errors.length,
          warningCount: validation.warnings.length,
          errors: validation.errors,
          warnings: validation.warnings,
        }
      : null,
    candidateImages,
    coverCandidates,
    tokenConfigured: !!token,
    tokenError,
    tokenSettingsUrl: TOKEN_SETTINGS_URL,
    existingGames,
    allowedGenres: PLAY_GENRES,
    allowedControls: PLAY_CONTROLS,
    allowedOrientations: PLAY_ORIENTATIONS,
    questionsForDeveloper: [
      "New game or updating an existing Foundry Play game (and if updating, patch notes + whether content changed for rated games)?",
      "Title, semver Version (e.g. 1.0.0), and URL slug?",
      "Short About / description (at least 20 characters), 1-3 genres, controls (keyboard/gamepad/touch), orientation, whether it is Optimized for Mobile (all games remain playable on desktop), and free vs. paid price?",
      coverCandidates.length > 0
        ? `Cover image (16:10, at least 640x400): found ${coverCandidates.map(c => `${c.path} (${c.width}x${c.height})`).join(", ")}. Use one of these, another file, or skip and upload manually on Play Studio?`
        : candidateImages.length > 0
          ? `Found images in the project (${candidateImages.slice(0, 5).map(c => `${c.path} [${c.width}x${c.height}]`).join(", ")}), none matching 16:10 >= 640x400 yet. Resize/use one, provide a 16:10 image path, or skip and upload manually on Play Studio?`
          : "Cover image (16:10, at least 640x400): provide a file path in the project, or skip and upload manually once it is on Foundry Play?",
      "Any screenshots from the project to upload (up to 8), or skip for now?",
    ],
  };
}

function syncManifestIfRequested(buildDir, isZip, { title, version, controls, orientation, mobileOptimized }) {
  if (isZip || (!title && !version && !controls && !orientation && typeof mobileOptimized !== "boolean")) return null;
  const manifestPath = join(buildDir, "foundry-play.json");
  if (!existsSync(manifestPath)) return null;
  const manifest = readJsonSafe(manifestPath);
  if (!manifest || typeof manifest !== "object") return null;

  let changed = false;
  if (title && manifest.name !== title) {
    manifest.name = title;
    changed = true;
  }
  if (version) {
    if (!SEMVER_RE.test(version)) {
      throw new Error(`Invalid --version "${version}". Use semver format like "1.0.0".`);
    }
    if (manifest.version !== version) {
      manifest.version = version;
      changed = true;
    }
  }
  if (orientation && ["landscape", "portrait", "any"].includes(orientation)) {
    manifest.display = { ...(manifest.display || {}), orientation };
    changed = true;
  }
  if (controls && controls.length > 0) {
    const existingSupported = Array.isArray(manifest.inputs?.supported) ? manifest.inputs.supported : [];
    const supported = [...new Set([...controls, ...(existingSupported.includes("mouse") ? ["mouse"] : [])])];
    const primary = manifest.inputs?.primary && supported.includes(manifest.inputs.primary) ? manifest.inputs.primary : supported[0];
    manifest.inputs = {
      ...(manifest.inputs || {}),
      supported,
      primary,
      touchPlayable: supported.includes("touch"),
    };
    changed = true;
  }
  if (typeof mobileOptimized === "boolean" && manifest.inputs?.mobileOptimized !== mobileOptimized) {
    manifest.inputs = {
      ...(manifest.inputs || {}),
      mobileOptimized,
    };
    changed = true;
  }
  if (changed) {
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  }
  return { manifestPath, manifest, changed };
}

/**
 * Interactive terminal wizard when a developer runs `foundry-play publish` directly in a TTY.
 */
async function promptInteractive(options) {
  const rl = createInterface({ input, output });
  const ask = async (question, defaultVal = "") => {
    const suffix = defaultVal ? ` [${defaultVal}]` : "";
    const answer = (await rl.question(`${question}${suffix}: `)).trim();
    return answer || defaultVal;
  };
  try {
    const inspection = await inspectProjectForPublish({
      target: options.target || ".",
      projectDir: options.projectDir,
      token: options.token,
      apiBase: options.apiBase,
    });
    console.log(`\nFoundry Play Publisher\nProject: ${inspection.projectDir}\nBuild target: ${inspection.buildTarget}\n`);
    let token = options.token;
    if (!token) {
      console.log(`Create a personal token with Marketplace write access at: ${TOKEN_SETTINGS_URL}`);
      token = await ask("Foundry personal token (fdy_...)");
      if (!token) throw new Error("A Foundry personal token is required to upload.");
    }

    let existingGames = inspection.existingGames;
    if (!existingGames) {
      const listed = await listStudioGames({ token, apiBase: options.apiBase });
      existingGames = (listed.items || []).map(g => ({
        id: g.id,
        slug: g.slug,
        title: g.title,
        state: g.state,
      }));
    }

    let gameId = options.gameId || "";
    let create = !!options.create;
    if (!gameId && !create) {
      if (existingGames.length > 0) {
        console.log("\nYour Play Studio games:");
        existingGames.forEach((g, idx) => console.log(`  ${idx + 1}. ${g.title} (${g.slug}, ${g.state})`));
        const choice = await ask("Enter a number to update an existing game, or 'new' to create a new game", "new");
        const index = Number(choice);
        if (Number.isInteger(index) && index >= 1 && index <= existingGames.length) {
          gameId = existingGames[index - 1].id;
        } else {
          create = true;
        }
      } else {
        create = true;
      }
    }

    const title = options.title || (await ask("Game title", inspection.suggestedTitle));
    const version = options.version || (await ask("Version (semver)", inspection.suggestedVersion));
    const slug = options.slug || (create ? await ask("URL slug (leave blank to auto-generate)", "") : "");
    const description =
      options.description !== undefined
        ? options.description
        : await ask("Short About / description (20+ chars for publishing, or Enter to skip)", "");
    const genresRaw =
      options.genres !== undefined
        ? options.genres
        : await ask(`Genres (1-3 comma-separated from: ${PLAY_GENRES.join(", ")})`, "");
    const controlsRaw =
      options.controls !== undefined
        ? options.controls
        : await ask("Controls (comma-separated: keyboard, gamepad, touch)", "keyboard");
    const orientation =
      options.orientation || (await ask("Orientation (landscape, portrait, any)", inspection.manifest?.display?.orientation || "landscape"));
    const defaultMobile =
      inspection.manifest?.inputs?.mobileOptimized ?? inspection.manifest?.inputs?.touchPlayable ? "yes" : "no";
    const mobileOptimized =
      typeof options.mobileOptimized === "boolean"
        ? options.mobileOptimized
        : ["y", "yes", "true", "1"].includes(
            (await ask("Optimized for Mobile? (yes/no; all games stay playable on desktop)", defaultMobile)).toLowerCase(),
          );
    const priceRaw = options.price !== undefined ? options.price : await ask("Price ('free' or dollar amount like 4.99)", "free");

    let cover = options.cover || "";
    let skipCover = !!options.skipCover;
    if (!cover && !skipCover) {
      if (inspection.candidateImages.length > 0) {
        console.log("\nImages found in this project:");
        inspection.candidateImages.slice(0, 8).forEach((img, idx) => {
          const badge = img.coverEligible ? " [16:10 OK]" : ` [${img.width}x${img.height}, needs 16:10 >=640x400]`;
          console.log(`  ${idx + 1}. ${img.path}${badge}`);
        });
        const pick = await ask("Cover image (number, path, or 'manual' to upload later on Foundry Play)", "manual");
        if (!pick || pick.toLowerCase() === "manual" || pick.toLowerCase() === "skip") {
          skipCover = true;
        } else {
          const idx = Number(pick);
          if (Number.isInteger(idx) && idx >= 1 && idx <= Math.min(8, inspection.candidateImages.length)) {
            cover = inspection.candidateImages[idx - 1].absolutePath;
          } else {
            cover = resolve(inspection.projectDir, pick);
          }
        }
      } else {
        const pick = await ask("Cover image path (16:10, >=640x400) or 'manual' to upload later on Play Studio", "manual");
        if (!pick || pick.toLowerCase() === "manual" || pick.toLowerCase() === "skip") {
          skipCover = true;
        } else {
          cover = resolve(inspection.projectDir, pick);
        }
      }
    }

    let notes = options.notes || "";
    if (!notes && !create) {
      notes = await ask("Update / patch notes (optional)", "");
    }

    return {
      ...options,
      target: inspection.buildTarget,
      token,
      create,
      gameId,
      title,
      version,
      slug: slug || undefined,
      description: description || undefined,
      genres: genresRaw || undefined,
      controls: controlsRaw || undefined,
      orientation,
      mobileOptimized,
      price: priceRaw,
      cover: cover || undefined,
      skipCover,
      notes: notes || undefined,
    };
  } finally {
    rl.close();
  }
}

/**
 * End-to-end publisher for both coding agents (non-interactive + --json) and humans (--interactive):
 * validates build, updates manifest version if requested, creates or loads the game, uploads
 * optional cover/screenshots, patches metadata, uploads the build ZIP, and waits for inspection.
 */
export async function publishGame(rawOptions = {}) {
  const quiet = !!rawOptions.json;
  const shouldPrompt =
    rawOptions.interactive ||
    (!rawOptions.inspect && !rawOptions.gameId && !rawOptions.create && !quiet && input.isTTY && output.isTTY);
  const options = shouldPrompt ? await promptInteractive(rawOptions) : rawOptions;

  if (options.inspect) {
    const inspection = await inspectProjectForPublish({
      target: options.target || ".",
      projectDir: options.projectDir,
      token: options.token || "",
      apiBase: options.apiBase || "https://api.joinfoundry.xyz",
    });
    if (quiet) {
      console.log(JSON.stringify(inspection, null, 2));
    } else {
      console.log(`Project: ${inspection.projectDir}`);
      console.log(`Build target: ${inspection.buildTarget} (${inspection.hasBuild ? "found" : "not found"})`);
      console.log(`Manifest: ${inspection.manifestPath || "none"} (title: ${inspection.suggestedTitle}, version: ${inspection.suggestedVersion})`);
      console.log(`Token configured: ${inspection.tokenConfigured ? "yes" : `no (create one at ${TOKEN_SETTINGS_URL})`}`);
      if (inspection.coverCandidates.length) {
        console.log("Cover-ready images (16:10, >=640x400):");
        for (const img of inspection.coverCandidates) console.log(`  - ${img.path} (${img.width}x${img.height})`);
      } else if (inspection.candidateImages.length) {
        console.log("Project images (none currently 16:10 >=640x400):");
        for (const img of inspection.candidateImages.slice(0, 6)) console.log(`  - ${img.path} (${img.coverNote})`);
      } else {
        console.log("Project images: none found (developer can upload manually in Play Studio).");
      }
      if (inspection.existingGames) {
        console.log(`Existing Play Studio games: ${inspection.existingGames.length}`);
        for (const g of inspection.existingGames) console.log(`  - ${g.title} [${g.slug}] (${g.state})`);
      }
    }
    return inspection;
  }

  const token = options.token || "";
  const apiBase = options.apiBase || "https://api.joinfoundry.xyz";
  if (!token) {
    throw new Error(`Missing Foundry personal token. Pass --token <fdy_...> or set FOUNDRY_API_TOKEN (create at ${TOKEN_SETTINGS_URL}).`);
  }
  if (!options.gameId && !options.create) {
    throw new Error("Pass --create (for a new game) or --game <id-or-slug> (to update an existing game), or run with --inspect / --interactive.");
  }

  const detected = detectBuildTarget(options.target || ".", options.projectDir || ".");
  if (!detected.hasBuild) {
    throw new Error(`No build found at "${detected.buildDir}". Build your game first so index.html is at the root of the output folder or ZIP.`);
  }

  const genres = splitCsv(options.genres);
  if (genres) {
    const invalid = genres.filter(g => !PLAY_GENRES.includes(g));
    if (invalid.length) throw new Error(`Unknown genre(s): ${invalid.join(", ")}. Allowed: ${PLAY_GENRES.join(", ")}`);
    if (genres.length > 3) throw new Error("Choose up to 3 genres.");
  }
  const controls = splitCsv(options.controls);
  if (controls) {
    const invalid = controls.filter(c => !PLAY_CONTROLS.includes(c));
    if (invalid.length) throw new Error(`Unknown control(s): ${invalid.join(", ")}. Allowed: ${PLAY_CONTROLS.join(", ")}`);
  }
  const orientation = options.orientation ? String(options.orientation).trim().toLowerCase() : undefined;
  if (orientation && !PLAY_ORIENTATIONS.includes(orientation)) {
    throw new Error(`Unknown orientation "${orientation}". Allowed: ${PLAY_ORIENTATIONS.join(", ")}`);
  }
  const price = parsePriceToCents(options.price);

  // Sync title/version/controls/orientation/mobileOptimized into foundry-play.json before validation & packaging.
  syncManifestIfRequested(detected.buildDir, detected.isZip, {
    title: options.title,
    version: options.version,
    controls,
    orientation,
    mobileOptimized: options.mobileOptimized,
  });

  // Validate build BEFORE creating/modifying anything on Foundry Play.
  const preCheck = validateBuild(detected.buildDir);
  if (!preCheck.ok) {
    const errList = preCheck.errors.map(e => `${e.code}: ${e.message}${e.file ? ` (${e.file})` : ""}`).join("\n");
    throw new Error(`Build failed Foundry Play validation. Fix blocking errors first:\n${errList}`);
  }

  let studio;
  let created = false;
  if (options.create) {
    const title = String(options.title || preCheck.manifest?.name || "").trim();
    if (title.length < 2) {
      throw new Error("Missing --title (at least 2 characters) for creating a new game.");
    }
    if (!quiet) console.log(`Creating Play Studio draft "${title}"...`);
    studio = await createStudioGame({ title, slug: options.slug, token, apiBase });
    created = true;
  } else {
    studio = await getStudioGame({ gameId: options.gameId, token, apiBase });
  }

  const gameId = studio.game.id;
  let revision = studio.game.revision;

  // Optional cover & screenshot uploads.
  let coverMedia = null;
  if (options.cover && !options.skipCover) {
    coverMedia = await uploadStudioImage({
      filePath: options.cover,
      kind: "cover",
      token,
      apiBase,
      wait: true,
      quiet,
    });
  }

  const screenshotPaths = splitCsv(options.screenshots) || [];
  if (screenshotPaths.length > 8) throw new Error("You can upload up to 8 screenshots.");
  const uploadedScreenshots = [];
  for (const shotPath of screenshotPaths) {
    const uploaded = await uploadStudioImage({
      filePath: shotPath,
      kind: "screenshot",
      token,
      apiBase,
      wait: true,
      quiet,
    });
    uploadedScreenshots.push(uploaded);
  }

  // Patch game metadata if any fields or images were supplied.
  const patch = {};
  if (options.title && !created) patch.title = String(options.title).trim();
  if (options.slug && !created) patch.slug = String(options.slug).trim().toLowerCase();
  if (options.description !== undefined) patch.description = String(options.description).trim();
  if (genres && genres.length > 0) patch.genres = genres;
  if (controls && controls.length > 0) patch.controls = controls;
  if (orientation) patch.orientation = orientation;
  if (typeof options.mobileOptimized === "boolean") patch.mobileOptimized = options.mobileOptimized;
  if (price !== undefined) patch.price = price;
  if (coverMedia) patch.coverMediaId = coverMedia.mediaId;
  if (uploadedScreenshots.length > 0) {
    const existingShotIds = (studio.game.screenshots || []).map(s => s.id);
    patch.screenshotMediaIds = [...new Set([...existingShotIds, ...uploadedScreenshots.map(s => s.mediaId)])].slice(0, 8);
  }
  if (Object.keys(patch).length > 0) {
    patch.revision = revision;
    if (!quiet) console.log("Saving game metadata to Play Studio...");
    studio = await updateStudioGame({ gameId, patch, token, apiBase });
    revision = studio.game.revision;
  }

  // Upload the validated build (or demo) ZIP.
  const uploadResult = await uploadBuild({
    target: detected.buildDir,
    gameId,
    token,
    slot: options.slot === "demo" ? "demo" : "build",
    notes: options.notes,
    contentChanged: options.contentChanged,
    wait: options.wait !== false,
    apiBase,
    quiet,
  });

  // Fetch final game state so checklist & links are 100% current.
  const latest = await getStudioGame({ gameId, token, apiBase });
  const summary = {
    ok: true,
    created,
    gameId: latest.game.id,
    slug: latest.game.slug,
    title: latest.game.title,
    version: latest.game.manifest?.version || options.version || preCheck.manifest?.version || null,
    state: latest.game.state,
    studioUrl: latest.studioUrl,
    playUrl: latest.playUrl,
    coverUploaded: !!coverMedia,
    coverSkipped: !coverMedia && !latest.game.cover,
    screenshotsUploaded: uploadedScreenshots.length,
    upload: {
      uploadId: uploadResult.uploadId,
      state: uploadResult.state,
      live: uploadResult.live,
      build: latest.game[options.slot === "demo" ? "demo" : "build"] || uploadResult.build || null,
    },
    publishChecklist: latest.publishChecklist || null,
  };

  if (quiet) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`\nUploaded "${summary.title}" (${summary.slug})`);
    console.log(`Play Studio: ${summary.studioUrl}`);
    if (summary.state === "published") {
      console.log(`Live page:   ${summary.playUrl}`);
    } else if (summary.publishChecklist?.missing?.length) {
      console.log("\nRemaining items to publish in Play Studio:");
      for (const item of summary.publishChecklist.missing) {
        console.log(`  - ${item}`);
      }
    }
  }
  return summary;
}
