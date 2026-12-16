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
    summary: "Find projects, playtests, tools, courses, streams and people."
  },
  {
    name: "Alloy",
    summary: "Build with your team in Hubs; share devlogs on Pulse."
  },
  {
    name: "Glint",
    summary: "Browser games: play in the Arcade, or ship your own."
  },
  {
    name: "Your Studio",
    summary: "Your Workspace and Settings: make and manage your stuff."
  }
];

export const PROJECT_ALTERNATIVES_DESKTOP: ReadonlyArray<{ need: string; where: string }> = [
  { need: "Something to play", where: "Glint › Arcade" },
  { need: "Something to buy", where: "Marketplace" },
  { need: "Testers for your build", where: "UX Testing" }
];

export const PROJECT_ALTERNATIVES_MOBILE: ReadonlyArray<{ need: string; where: string }> = [
  { need: "Something to play", where: "More › Arcade" },
  { need: "Something to buy", where: "Market" },
  { need: "Testers for a build", where: "More › UX Testing" }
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
      title: "One account, four spaces",
      body: "Every link in this sidebar belongs to one of these. The names are brands, so here's what each one is for.",
      selectors: [".app-rail .app-rail-scroll", ".app-rail"],
      placement: "right",
      spotlightPadding: 6
    },
    mobile: {
      title: "One account, four spaces",
      body: "Everything under More belongs to one of these. The names are brands, so here's what each one is for.",
      selectors: [".phone-tabs > button:last-child", ".family-bar-rail-toggle"],
      placement: "top",
      spotlightPadding: 4
    }
  },
  {
    id: "projects",
    kind: "project",
    desktop: {
      title: "A Project is a team page, not a game",
      body: "Projects are recruiting listings: what a team is building, proof of progress, and open roles with written terms. You join a Project. You can't play or buy one.",
      selectors: ['.app-rail a[href="/projects"]', ".app-rail .app-rail-scroll"],
      placement: "right",
      spotlightPadding: 4
    },
    mobile: {
      title: "A Project is a team page, not a game",
      body: "Projects are recruiting listings: what a team is building, proof of progress, and open roles with written terms. You join one; you can't play or buy it.",
      selectors: ['.phone-tabs a[href="/projects"]', ".phone-tabs"],
      placement: "top",
      spotlightPadding: 4
    }
  },
  {
    id: "workspace",
    kind: "workspace",
    desktop: {
      title: "Make things in Workspace",
      body: "Your home base. Everything you create and manage starts here:",
      selectors: ['.app-rail a[href="/workspace"]', ".app-rail .app-rail-scroll"],
      placement: "right",
      spotlightPadding: 4
    },
    mobile: {
      title: "Make things in Workspace",
      body: "Your home base. Everything you create and manage starts here:",
      selectors: ['.phone-tabs a[href="/workspace"]', ".phone-tabs"],
      placement: "top",
      spotlightPadding: 4
    }
  },
  {
    id: "build-doors",
    kind: "build-doors",
    desktop: {
      title: "Got a build? Pick the right door",
      selectors: ['.app-rail a[href="/glint/studio"]', '.app-rail a[href="/glint"]'],
      placement: "right",
      spotlightPadding: 4
    },
    mobile: {
      title: "Glint is for browser games",
      body: "Play them in the Arcade under More. Shipping a build of your own? Pick the right door:",
      selectors: [".phone-tabs > button:last-child", ".family-bar-rail-toggle"],
      placement: "top",
      spotlightPadding: 4
    }
  },
  {
    id: "xray",
    kind: "xray",
    desktop: {
      title: "Package X-Ray looks inside first",
      body: "Uploaded APKs, ZIPs, Glint builds and Marketplace releases get an automated static check before anyone downloads or runs them. Nothing is executed.",
      selectors: [".xray-badge", '.front-utility-bar a[href="/try/package-xray"]'],
      placement: "bottom",
      spotlightPadding: 6
    },
    mobile: {
      title: "Package X-Ray looks inside first",
      body: "APKs, ZIPs, Glint builds and Marketplace releases get an automated static check before anyone runs them. Nothing is executed.",
      selectors: [".xray-badge", '.front-utility-bar a[href="/try/package-xray"]'],
      placement: "bottom",
      spotlightPadding: 6
    }
  },
  {
    id: "replay",
    kind: "replay",
    desktop: {
      title: "Replay this tour anytime",
      body: "It lives in Help, next to the docs and support.",
      selectors: [".family-bar-help", ".family-bar-account"],
      placement: "bottom",
      spotlightPadding: 5
    },
    mobile: {
      title: "Replay this tour anytime",
      body: "It's under Help, next to the docs and support.",
      selectors: [".family-bar-help", ".family-bar-account"],
      placement: "bottom",
      spotlightPadding: 5
    }
  }
];
