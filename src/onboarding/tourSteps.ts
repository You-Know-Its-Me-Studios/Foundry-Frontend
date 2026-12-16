export type TourPlacement = "right" | "bottom" | "top" | "center";

export type TourStepKind =
  | "spaces"
  | "project"
  | "workspace"
  | "build-doors"
  | "xray"
  | "replay";

export interface TourStepVariant {
  title: string;
  body?: string;
  selectors: readonly string[];
  placement: TourPlacement;
  spotlightPadding?: number;
}

export interface TourStepDef {
  id: string;
  kind: TourStepKind;
  desktop: TourStepVariant;
  mobile: TourStepVariant;
}

export const SPACE_ROWS: ReadonlyArray<{ name: string; summary: string }> = [
  {
    name: "Foundry",
    summary: "Projects, playtests, tools, courses, streams, and creators."
  },
  {
    name: "Alloy",
    summary: "Team Hubs and devlogs on Pulse."
  },
  {
    name: "Glint",
    summary: "Browser games in the Arcade and HTML5/WebGL publishing."
  },
  {
    name: "Your Studio",
    summary: "Workspace and Settings for your projects, store, files, and account."
  }
];

export const PROJECT_ALTERNATIVES_DESKTOP: ReadonlyArray<{ need: string; where: string }> = [
  { need: "Browser games", where: "Glint › Arcade" },
  { need: "Tools, assets & courses", where: "Marketplace" },
  { need: "Playtests", where: "UX Testing" }
];

export const PROJECT_ALTERNATIVES_MOBILE: ReadonlyArray<{ need: string; where: string }> = [
  { need: "Browser games", where: "More › Arcade" },
  { need: "Tools, assets & courses", where: "Market" },
  { need: "Playtests", where: "More › UX Testing" }
];

export const WORKSPACE_CHIPS: readonly string[] = [
  "Project drafts",
  "My Store",
  "Playtests",
  "My Files",
  "Profile & 3D card"
];

export const XRAY_CHECKS: readonly string[] = [
  "Source or binaries",
  "Hosts it contacts",
  "System access",
  "SHA-256 checksum"
];

export const GUIDED_TOUR_STEPS: readonly TourStepDef[] = [
  {
    id: "spaces",
    kind: "spaces",
    desktop: {
      title: "Four spaces, one account",
      body: "The sidebar is grouped into four areas:",
      selectors: [".app-rail .app-rail-scroll", ".app-rail"],
      placement: "right",
      spotlightPadding: 6
    },
    mobile: {
      title: "Four spaces, one account",
      body: "Navigation is grouped into four areas:",
      selectors: [".phone-tabs > button:last-child", ".family-bar-rail-toggle"],
      placement: "top",
      spotlightPadding: 4
    }
  },
  {
    id: "projects",
    kind: "project",
    desktop: {
      title: "Projects",
      body: "Team listings with progress updates and open roles under written terms.",
      selectors: ['.app-rail a[href="/projects"]', ".app-rail .app-rail-scroll"],
      placement: "right",
      spotlightPadding: 4
    },
    mobile: {
      title: "Projects",
      body: "Team listings with progress updates and open roles under written terms.",
      selectors: ['.phone-tabs a[href="/projects"]', ".phone-tabs"],
      placement: "top",
      spotlightPadding: 4
    }
  },
  {
    id: "workspace",
    kind: "workspace",
    desktop: {
      title: "Workspace",
      body: "Create and manage your work from one place:",
      selectors: ['.app-rail a[href="/workspace"]', ".app-rail .app-rail-scroll"],
      placement: "right",
      spotlightPadding: 4
    },
    mobile: {
      title: "Workspace",
      body: "Create and manage your work from one place:",
      selectors: ['.phone-tabs a[href="/workspace"]', ".phone-tabs"],
      placement: "top",
      spotlightPadding: 4
    }
  },
  {
    id: "build-doors",
    kind: "build-doors",
    desktop: {
      title: "Publishing & testing builds",
      selectors: ['.app-rail a[href="/glint/studio"]', '.app-rail a[href="/glint"]'],
      placement: "right",
      spotlightPadding: 4
    },
    mobile: {
      title: "Glint & UX Testing",
      body: "Play browser games in Arcade under More, or upload builds here:",
      selectors: [".phone-tabs > button:last-child", ".family-bar-rail-toggle"],
      placement: "top",
      spotlightPadding: 4
    }
  },
  {
    id: "xray",
    kind: "xray",
    desktop: {
      title: "Package X-Ray",
      body: "Uploaded APKs, ZIPs, Glint builds, and Marketplace releases run through automated static inspection before download. Nothing is executed.",
      selectors: [".xray-badge", '.front-utility-bar a[href="/try/package-xray"]'],
      placement: "bottom",
      spotlightPadding: 6
    },
    mobile: {
      title: "Package X-Ray",
      body: "Uploaded APKs, ZIPs, Glint builds, and Marketplace releases run through automated static inspection before download. Nothing is executed.",
      selectors: [".xray-badge", '.front-utility-bar a[href="/try/package-xray"]'],
      placement: "bottom",
      spotlightPadding: 6
    }
  },
  {
    id: "replay",
    kind: "replay",
    desktop: {
      title: "Help & search",
      body: "Reopen this tour, the start picker, or docs from the Help menu.",
      selectors: [".family-bar-help", ".family-bar-account"],
      placement: "bottom",
      spotlightPadding: 5
    },
    mobile: {
      title: "Help & search",
      body: "Reopen this tour, the start picker, or docs from the Help menu.",
      selectors: [".family-bar-help", ".family-bar-account"],
      placement: "bottom",
      spotlightPadding: 5
    }
  }
];
