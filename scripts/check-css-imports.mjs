#!/usr/bin/env node
// Fails when a component uses a class whose styles live only in a stylesheet
// its page never loads. Such a page looks right only after another page has
// loaded that stylesheet, and is unstyled when opened directly.
//
// For every bundle entry (src/main.tsx and each dynamic import()), the check
// collects the CSS reachable through static imports plus the CSS loaded by
// main.tsx, then checks each className literal in that bundle against it.
//
// Fix a finding by importing the stylesheet in the component that uses the
// class. Add to ALLOWED only classes that are deliberately styled in one
// context (for example `.person-detail .profile-work-card`).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");

/** module (relative to src) -> classes, or "*" for every class in that module. */
const ALLOWED = {
  // Alloy primitives are styled only under .alloy-app, which loads its own CSS.
  "alloy/ui.tsx": "*",
  "alloy/Amity.tsx": "*",
  // Screens AlloyApp loads on first open render inside its shell, after its alloy.css and alloy-shell.css.
  "alloy/ActionPopover.tsx": "*",
  "alloy/AgentAccess.tsx": "*",
  "alloy/Board.tsx": "*",
  "alloy/Communities.tsx": "*",
  "alloy/CommunityManagement.tsx": "*",
  "alloy/CommunitySetup.tsx": "*",
  "alloy/communityShared.tsx": "*",
  "alloy/People.tsx": "*",
  "alloy/Search.tsx": "*",
  "alloy/Settings.tsx": "*",
  "alloy/WorkbenchCollection.tsx": "*",
  "alloy/BoardTaskDialog.tsx": "*",
  "alloy/BuildPlayer.tsx": "*",
  "alloy/IterationAcceptance.tsx": "*",
  "alloy/IterationCompare.tsx": "*",
  "alloy/ObservationMedia.tsx": "*",
  "alloy/Recorder.tsx": "*",
  "alloy/Worktable.tsx": "*",
  "alloy/WorktableParts.tsx": "*",
  // Lazy Workbench viewers render only inside the Worktable, under the loaded .alloy-app CSS.
  "alloy/ModelTurntable.tsx": ["alloy-secondary", "alloy-muted"],
  "alloy/SpriteStepper.tsx": ["alloy-icon", "alloy-muted"],
  "main.tsx": ["alloy-gate"],
  // Scoped hooks: these classes are styled only inside one page's selectors.
  "components/PageFrame.tsx": ["foundry-page"],
  "pages/ProjectEditor.tsx": ["foundry-page"],
  "components/ProfileFeatures.tsx": "*",
  "components/ListingImages.tsx": ["hint"],
  "components/MarketplacePreviewEditor.tsx": ["hint"],
  "components/ui/upload-field.tsx": ["hint"],
  "pages/community-editor/ComplexFieldRenderers.tsx": ["hint"],
  "pages/community-editor/CommunityEditorPanels.tsx": ["hint"],
  "components/LiveControls.tsx": ["working-window-row"],
  "components/CollaborationFields.tsx": ["is-bare"],
  // Foundry-only header slot classes on components shared with Alloy and Glint.
  "amity/AmityWidget.tsx": ["notification-menu", "notification-link"],
  "platform/FeedbackButton.tsx": ["notification-link"],
  // `<video preload="metadata">` attribute string picked up by static scanner.
  "alloy/ConversationMessages.tsx": ["metadata"]
};

const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(tsx?|jsx?|css)$/.test(entry.name) && !/\.(test|spec)\.|\.d\.ts$/.test(entry.name))
      files.push(full);
  }
})(src);

const extensions = [
  "",
  ".tsx",
  ".ts",
  ".jsx",
  ".js",
  ".css",
  "/index.tsx",
  "/index.ts",
  "/index.js"
];
function resolve(from, spec) {
  let base;
  if (spec.startsWith("@/")) base = path.join(src, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  else return null;
  for (const ext of extensions) {
    const candidate = base + ext;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}
const stripComments = text =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const isClass = token => /^-?[_a-zA-Z][\w-]*$/.test(token);

const staticImports = new Map();
const dynamicImports = new Map();
const usedClasses = new Map();
const definedIn = new Map();

for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  if (file.endsWith(".css")) {
    staticImports.set(
      file,
      [...text.matchAll(/@import\s+["']([^"']+)["']/g)]
        .map(m => resolve(file, m[1]))
        .filter(Boolean)
    );
    if (!file.endsWith(".module.css")) {
      const selectors = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{[^{}]*\}/g, "{}");
      for (const m of selectors.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) {
        if (!definedIn.has(m[1])) definedIn.set(m[1], new Set());
        definedIn.get(m[1]).add(file);
      }
    }
    continue;
  }
  const code = stripComments(text);
  staticImports.set(
    file,
    [...code.matchAll(/^\s*(?:import|export)\s+(?!type\s)(?:[^"';]*?\sfrom\s+)?["']([^"']+)["']/gm)]
      .map(m => resolve(file, m[1]))
      .filter(Boolean)
  );
  dynamicImports.set(
    file,
    [...code.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)]
      .map(m => resolve(file, m[1]))
      .filter(Boolean)
  );
  const used = new Set();
  const attribute = /className\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([\s\S]*?)\}(?=\s*[\w-]+=|\s*\/?>))/g;
  for (const m of code.matchAll(attribute)) {
    const literals =
      m[3] != null
        ? [...m[3].matchAll(/["'`]([^"'`]*)["'`]/g)].map(x => x[1].replace(/\$\{[^}]*\}/g, " "))
        : [m[1] ?? m[2] ?? ""];
    for (const literal of literals)
      for (const token of literal.split(/\s+/)) if (isClass(token)) used.add(token);
  }
  for (const m of code.matchAll(/(?:clsx|cx)\s*\(\s*([^)]*)\)/g))
    for (const x of m[1].matchAll(/["'`]([\w\s-]+)["'`]/g))
      for (const token of x[1].split(/\s+/)) if (isClass(token)) used.add(token);
  usedClasses.set(file, used);
}

function closure(start) {
  const seen = new Set();
  const stack = [start];
  while (stack.length) {
    const file = stack.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    for (const next of staticImports.get(file) || []) stack.push(next);
  }
  return seen;
}

const relative = file => path.relative(src, file).split(path.sep).join("/");
const rootEntries = [
  path.join(src, "main.tsx"),
  path.join(src, "alloy", "entry.tsx"),
  path.join(src, "glint", "entry.tsx")
].filter(entry => fs.existsSync(entry));

function reachableEntries(rootEntry) {
  const seen = new Set();
  const queue = [rootEntry];
  while (queue.length) {
    const current = queue.pop();
    if (seen.has(current)) continue;
    seen.add(current);
    for (const mod of closure(current)) {
      for (const next of dynamicImports.get(mod) || []) {
        if (!seen.has(next)) queue.push(next);
      }
    }
  }
  return seen;
}

const findings = new Map();
let totalChecked = 0;
for (const rootEntry of rootEntries) {
  const global = closure(rootEntry);
  const entries = reachableEntries(rootEntry);
  totalChecked += entries.size;
  for (const entry of entries) {
    const modules = closure(entry);
    const available = new Set([...modules, ...global].filter(f => f.endsWith(".css")));
    for (const module of modules) {
      const used = usedClasses.get(module);
      if (!used) continue;
      const name = relative(module);
      const allowed = ALLOWED[name];
      for (const token of used) {
        const sources = definedIn.get(token);
        if (!sources || [...sources].some(f => available.has(f))) continue;
        if (allowed === "*" || (Array.isArray(allowed) && allowed.includes(token))) continue;
        const key = `${name} .${token}`;
        if (!findings.has(key))
          findings.set(key, { sources: [...sources].map(relative), entries: new Set() });
        findings.get(key).entries.add(`${relative(rootEntry)} -> ${relative(entry)}`);
      }
    }
  }
}

if (findings.size) {
  console.error(
    `Unloaded stylesheets: ${findings.size} class use(s) depend on CSS another page loads.\n`
  );
  for (const [key, { sources, entries }] of findings)
    console.error(
      `  ${key}\n    styled in ${sources.join(", ")}\n    missing from ${[...entries].slice(0, 3).join(", ")}`
    );
  console.error("\nImport the stylesheet in the component that uses the class.");
  process.exit(1);
}

// Verify heavy/quarantined modules never enter initial surface entry closures,
// and KidsPlayer never pulls in ParentControlCenter or qrcode.
const FORBIDDEN_INITIAL = [
  "alloy/homeCode.ts",
  "alloy/ModelTurntable.tsx",
  "member-tools/resume/pdf.ts",
  "glint/kids/ParentControlCenter.tsx",
  "glint/kids/KidsPlayer.tsx",
  "glint/GlintStudio.tsx",
  "glint/GlintGame.tsx",
  "debug/DebugPanelHost.tsx"
];
const isolationViolations = [];
for (const rootEntry of rootEntries) {
  const initialClosure = new Set([...closure(rootEntry)].map(relative));
  for (const banned of FORBIDDEN_INITIAL) {
    if (initialClosure.has(banned)) {
      isolationViolations.push(`${relative(rootEntry)} statically imports isolated module ${banned}`);
    }
  }
}
const kidsPlayerPath = path.join(src, "glint", "kids", "KidsPlayer.tsx");
if (fs.existsSync(kidsPlayerPath)) {
  const kidsPlayerClosure = new Set([...closure(kidsPlayerPath)].map(relative));
  if (kidsPlayerClosure.has("glint/kids/ParentControlCenter.tsx")) {
    isolationViolations.push("glint/kids/KidsPlayer.tsx statically imports glint/kids/ParentControlCenter.tsx");
  }
}
const parentControlPath = path.join(src, "glint", "kids", "ParentControlCenter.tsx");
if (fs.existsSync(parentControlPath)) {
  const parentCode = stripComments(fs.readFileSync(parentControlPath, "utf8"));
  if (/^\s*import\s+[^;]*["']qrcode["']/m.test(parentCode)) {
    isolationViolations.push("glint/kids/ParentControlCenter.tsx eagerly imports qrcode instead of lazy dynamic import()");
  }
}
if (isolationViolations.length) {
  console.error("Surface/bundle isolation violations:\n");
  for (const violation of isolationViolations) console.error(`  - ${violation}`);
  process.exit(1);
}
console.log(
  `CSS imports & surface isolation OK (${totalChecked} bundle checks across ${rootEntries.length} surface entries).`
);
