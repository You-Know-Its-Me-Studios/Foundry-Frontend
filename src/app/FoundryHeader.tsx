import type { ReactNode } from "react";
import {
  Books,
  Briefcase,
  Compass,
  Cube,
  FilmSlate,
  Flask,
  Folder,
  GameController,
  GearSix,
  GraduationCap,
  IdentificationCard,
  Play,
  Pulse,
  Question,
  ShoppingBag,
  Sparkle,
  SquaresFour,
  Stack,
  Storefront,
  Tag,
  Trophy,
  Users
} from "@/components/icons";
import { ColdMarketingBar, FamilyBar, FamilyBarSignedOut } from "../components/FamilyBar";
import { PlatformSearch } from "../components/search/PlatformSearch";
import { AppRail } from "../components/shell/AppRail";
import { PhoneNav } from "../components/shell/PhoneNav";
import { DrawerAccount } from "../components/shell/AccountMenu";
import type { ShellGroup, ShellLinkItem } from "../components/shell/ShellLink";
import { authenticationPath } from "../domain/application";
import { alloyPath, glintUrl } from "../domain/origins";
import {
  publicDestination,
  workspaceContext,
  workspaceProjectSection
} from "../domain/workspace-navigation";
import type { WorkspaceSummary } from "../services/workspace";
import { isSettingsDestination } from "./AccountLayout";

const icon = (Icon: typeof Briefcase) => <Icon size={18} />;

type WorkspaceCreatorActivity = {
  projects: boolean;
  testing: boolean;
  store: boolean;
};

function resolveCreatorActivity(
  workspace?: WorkspaceSummary,
  content = false
): WorkspaceCreatorActivity {
  const areas = (workspace?.areas as readonly string[] | undefined) || [];
  return {
    projects:
      areas.includes("projects") ||
      areas.includes("recruitment") ||
      (workspace?.ownedProjectIds?.length ?? 0) > 0 ||
      (workspace?.counts?.projects ?? 0) > 0,
    testing: areas.includes("testing"),
    store:
      content ||
      areas.includes("storefront") ||
      areas.includes("content") ||
      (workspace?.stores?.length ?? 0) > 0 ||
      (workspace?.storeCount ?? 0) > 0 ||
      (workspace?.ownedStoreCount ?? 0) > 0 ||
      (workspace?.managedStoreCount ?? 0) > 0 ||
      (workspace?.storeInvitationsCount ?? 0) > 0 ||
      (workspace?.counts?.products ?? 0) > 0 ||
      (workspace?.counts?.resources ?? 0) > 0
  };
}

/** The rail's destination for a path: maps consolidated sub-routes cleanly to their parent rail item. */
function currentDestination(pathname: string, signedIn: boolean) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (signedIn) {
    if (
      path === "/workspace/profile" ||
      path === "/business-card" ||
      path === "/workspace/publishing" ||
      path === "/workspace/link-hub" ||
      path.startsWith("/workspace/portfolio/") ||
      path.startsWith("/workspace/editor/portfolios/")
    )
      return "/workspace/profile";
    if (isSettingsDestination(path)) return "/workspace/settings";
    if (path === "/workspace/testing" || path === "/testing/me") return "/workspace/testing";
    if (
      path === "/workspace/recruitment" ||
      workspaceProjectSection(path) === "recruitment"
    )
      return "/workspace/projects";
    if (
      path === "/workspace/learning" ||
      path.startsWith("/workspace/learning/") ||
      path === "/workspace/saved" ||
      path === "/workspace/files"
    )
      return "/workspace/library";
    if (path === "/workspace/creator") return "/workspace/store";
    const context = path === "/workspace" ? "/workspace" : workspaceContext(path);
    if (context) {
      if (context === "/workspace/recruitment") return "/workspace/projects";
      if (
        context === "/workspace/learning" ||
        context === "/workspace/saved" ||
        context === "/workspace/files"
      )
        return "/workspace/library";
      if (context === "/workspace/creator") return "/workspace/store";
      return context;
    }
    if (/^\/workspace\//.test(path)) return path;
  }
  if (path === "/") return "/";
  if (/^\/(?:creator|live|showdowns|build-together|series|sprints|kits)(?:\/|$)/.test(path)) {
    return "/live";
  }
  const section = publicDestination(path);
  if (section) return section;
  if (path === "/pricing") return "/pricing";
  if (/^\/blog(?:\/|$)/.test(path)) return "/blog";
  if (path === "/roadmap") return "/roadmap";
  if (/^\/help(?:\/|$)/.test(path)) return "/help";
  return undefined;
}

const SECTION_LABELS: Record<string, string> = {
  "/": "Discover",
  "/projects": "Projects & Recruiting",
  "/testing": "Testing Suite",
  "/marketplace": "Marketplace",
  "/live": "Live & Play",
  "/people": "People",
  "/learning/courses": "Courses",
  "/workspace": "Workspace",
  "/workspace/projects": "My Projects",
  "/workspace/testing": "My Tests",
  "/workspace/store": "My Store",
  "/workspace/library": "Library & Files",
  "/workspace/profile": "Profile & Links",
  "/workspace/settings": "Settings",
  "/pricing": "Pricing",
  "/blog": "Blog",
  "/roadmap": "Roadmap",
  "/help": "Help & Docs",
  "/help/foundry/how-it-works": "How It Works"
};

function sectionLabelFor(pathname: string, signedIn: boolean): string | undefined {
  const destination = currentDestination(pathname, signedIn);
  if (destination && SECTION_LABELS[destination]) return SECTION_LABELS[destination];
  return undefined;
}

function alloySubHref(base: string, subPath: string): string {
  const cleanBase = base.replace(/\/+$/, "");
  return `${cleanBase}${subPath}`;
}

/** Desktop left siderail organized cleanly into 4 studio groups:
 * 1. Foundry (Discover, Projects & Recruiting, Testing Suite, Marketplace, Live & Play, People, Courses)
 * 2. Alloy (Team Hubs, Pulse, Explore Hubs)
 * 3. Glint (Glint Arcade, Game Jams, Glint Studio)
 * 4. Your Studio (signed-in Workspace + Settings pinned in the foot; or More for visitors). */
function foundryDesktopRail({
  pathname,
  signedIn,
  activity,
  alloyBase,
  unread,
  unreadError
}: {
  pathname: string;
  signedIn: boolean;
  activity: WorkspaceCreatorActivity;
  alloyBase: string;
  unread: number;
  unreadError?: string;
}) {
  const current = currentDestination(pathname, signedIn);
  const path = pathname.replace(/\/+$/, "") || "/";
  const link = (
    href: string,
    label: string,
    glyph: ReactNode,
    extra: Partial<ShellLinkItem> = {}
  ): ShellLinkItem => ({
    href,
    label,
    icon: glyph,
    prefetch: true,
    current: current === href ? (path === href ? "page" : "true") : undefined,
    ...extra
  });

  const groups: ShellGroup[] = [
    {
      id: "foundry",
      label: "Foundry",
      items: [
        link("/", "Discover", icon(Compass)),
        link("/projects", "Projects & Recruiting", icon(Briefcase)),
        link("/testing", "Testing Suite", icon(Flask)),
        link("/marketplace", "Marketplace", icon(ShoppingBag)),
        link("/live", "Live & Play", icon(Play), {
          badge: { label: "LIVE", tone: "live" }
        }),
        link("/people", "People", icon(Users)),
        link("/learning/courses", "Courses", icon(GraduationCap))
      ]
    },
    {
      id: "alloy",
      label: "Alloy",
      items: [
        {
          href: alloyBase,
          label: "Team Hubs",
          icon: icon(Stack),
          crossApp: true,
          count: unread > 0 && !unreadError ? unread : undefined
        },
        {
          href: alloySubHref(alloyBase, "/pulse"),
          label: "Pulse",
          icon: icon(Pulse),
          crossApp: true
        },
        {
          href: alloySubHref(alloyBase, "/communities"),
          label: "Explore Hubs",
          icon: icon(Compass),
          crossApp: true
        }
      ]
    },
    {
      id: "glint",
      label: "Glint",
      items: [
        {
          href: glintUrl("/"),
          label: "Glint Arcade",
          icon: icon(GameController),
          crossApp: true
        },
        {
          href: glintUrl("/jams"),
          label: "Game Jams",
          icon: icon(Trophy),
          crossApp: true
        },
        {
          href: glintUrl("/studio"),
          label: "Glint Studio",
          icon: icon(Cube),
          crossApp: true
        }
      ]
    }
  ];

  if (signedIn) {
    const creatorEntries: Array<{ active: boolean; item: ShellLinkItem }> = [
      { active: activity.projects, item: link("/workspace/projects", "My Projects", icon(Folder)) },
      { active: activity.testing, item: link("/workspace/testing", "My Tests", icon(Flask)) },
      { active: activity.store, item: link("/workspace/store", "My Store", icon(Storefront)) }
    ];
    const activeCreatorItems = creatorEntries.filter(entry => entry.active).map(entry => entry.item);
    const unstartedCreatorItems = creatorEntries
      .filter(entry => !entry.active)
      .map(entry => entry.item);

    groups.push({
      id: "studio",
      label: "Your Studio",
      items: [
        link("/workspace", "Workspace", icon(SquaresFour)),
        ...activeCreatorItems,
        link("/workspace/library", "Library & Files", icon(Books)),
        link("/workspace/profile", "Profile & Links", icon(IdentificationCard))
      ]
    });

    if (unstartedCreatorItems.length > 0) {
      groups.push({
        id: "start-creating",
        label: "Start Creating",
        collapsible: true,
        items: unstartedCreatorItems
      });
    }
  } else {
    groups.push({
      id: "more",
      label: "More",
      items: [
        link("/pricing", "Pricing", icon(Tag)),
        link("/help/foundry/how-it-works", "How It Works", icon(Compass)),
        link("/help", "Help", icon(Question))
      ]
    });
  }

  const footerLinks = signedIn ? [link("/pricing", "Pricing", icon(Tag))] : undefined;
  const settings = signedIn
    ? {
        href: "/workspace/settings",
        label: "Settings",
        icon: icon(GearSix),
        prefetch: true,
        current: isSettingsDestination(path)
          ? path === "/workspace/settings"
            ? ("page" as const)
            : ("true" as const)
          : undefined
      }
    : undefined;

  return { groups, footerLinks, settings };
}

/** Lean mobile companion navigation: 4 bottom tabs + a zero-duplicate More drawer matching
 * the activity-aware desktop rail (AccountMenu destinations stay in the top-bar menu). */
function foundryMobileNav({
  pathname,
  signedIn,
  activity
}: {
  pathname: string;
  signedIn: boolean;
  activity: WorkspaceCreatorActivity;
}) {
  const current = currentDestination(pathname, signedIn);
  const path = pathname.replace(/\/+$/, "") || "/";
  const link = (
    href: string,
    label: string,
    glyph: ReactNode,
    extra: Partial<ShellLinkItem> = {}
  ): ShellLinkItem => ({
    href,
    label,
    icon: glyph,
    prefetch: true,
    current: current === href ? (path === href ? "page" : "true") : undefined,
    ...extra
  });

  const tabs: ShellLinkItem[] = signedIn
    ? [
        link("/projects", "Projects", icon(Briefcase)),
        link("/testing", "Testing", icon(Flask)),
        link("/marketplace", "Market", icon(ShoppingBag)),
        link("/workspace", "Workspace", icon(SquaresFour), {
          current: path === "/workspace" ? "page" : path.startsWith("/workspace/") ? "true" : undefined
        })
      ]
    : [
        link("/projects", "Projects", icon(Briefcase)),
        link("/testing", "Testing", icon(Flask)),
        link("/marketplace", "Market", icon(ShoppingBag)),
        link("/learning/courses", "Courses", icon(GraduationCap))
      ];

  const groups: ShellGroup[] = [
    {
      id: "mobile-browse",
      label: "Foundry",
      items: [
        link("/", "Discover", icon(Compass)),
        link("/people", "People", icon(Users)),
        ...(signedIn ? [link("/learning/courses", "Courses", icon(GraduationCap))] : [])
      ]
    },
    {
      id: "mobile-live",
      label: "Live & Play",
      items: [
        link("/live", "Live Streams", icon(Play), { badge: { label: "LIVE", tone: "live" } }),
        link("/showdowns", "Showdowns", icon(Trophy)),
        link("/build-together", "Build Together", icon(GameController)),
        link("/series", "Series", icon(FilmSlate)),
        link("/sprints", "Micro-Sprints", icon(Sparkle)),
        link("/kits", "Style Kits", icon(SquaresFour))
      ]
    }
  ];

  if (signedIn) {
    const creatorEntries: Array<{ active: boolean; item: ShellLinkItem }> = [
      { active: activity.projects, item: link("/workspace/projects", "My Projects", icon(Folder)) },
      { active: activity.testing, item: link("/workspace/testing", "My Tests", icon(Flask)) },
      { active: activity.store, item: link("/workspace/store", "My Store", icon(Storefront)) }
    ];
    const activeCreatorItems = creatorEntries.filter(entry => entry.active).map(entry => entry.item);
    const unstartedCreatorItems = creatorEntries
      .filter(entry => !entry.active)
      .map(entry => entry.item);

    groups.push({
      id: "mobile-studio",
      label: "Your Studio",
      items: [
        ...activeCreatorItems,
        link("/workspace/library", "Library & Files", icon(Books)),
        link("/workspace/profile", "Profile & Links", icon(IdentificationCard))
      ]
    });

    if (unstartedCreatorItems.length > 0) {
      groups.push({
        id: "mobile-start-creating",
        label: "Start Creating",
        items: unstartedCreatorItems
      });
    }

    groups.push({
      id: "mobile-foundry",
      label: "More",
      items: [link("/pricing", "Pricing", icon(Tag))]
    });
  } else {
    groups.push({
      id: "mobile-more",
      label: "More",
      items: [
        link("/pricing", "Pricing", icon(Tag)),
        link("/help/foundry/how-it-works", "How It Works", icon(Compass)),
        link("/help", "Help", icon(Question))
      ]
    });
  }

  return { tabs, groups };
}

/** Foundry's shell around every page but the standalone ones: the slim 52px top utility bar,
 * the collapsible 4-group left siderail (with Theater Mode & mobile slide-over drawer), and
 * the lean phone bottom tabs. */
export function FoundryHeader({
  pathname,
  signedIn = false,
  home,
  coldLanding,
  account,
  drawerAccount,
  alloy,
  unread = 0,
  unreadError,
  notificationCount: _notificationCount,
  content = false,
  workspace,
  rail = true,
  desktopRail,
  phoneNav
}: {
  pathname: string;
  signedIn?: boolean;
  /** Where the top-left Foundry logo leads. Defaults to "/workspace" when signed in, "/" otherwise. */
  home?: string;
  /** Minimal cold marketing top bar without search, rail, or bottom tabs. Defaults to true on signed-out `/`. */
  coldLanding?: boolean;
  /** The bar's member controls (HeaderAccount); a visitor gets Sign In and Sign Up. */
  account?: ReactNode;
  /** The account section of the phone drawer. */
  drawerAccount?: ReactNode;
  alloy?: string;
  unread?: number;
  unreadError?: string;
  /** Kept for caller compatibility; notifications live in the top header bell. */
  notificationCount?: number;
  /** Kept for caller compatibility; signals store/content activity when workspace is absent. */
  content?: boolean;
  /** Workspace summary for activity-aware promotion of creator areas in the left rail and drawer. */
  workspace?: WorkspaceSummary;
  /** Shorthand default for both `desktopRail` and `phoneNav` when neither is passed explicitly. */
  rail?: boolean;
  /** Desktop left rail visibility (false on signed-out `/` and authentication pages). */
  desktopRail?: boolean;
  /** Mobile bottom tab bar and More drawer visibility (false on cold `/` and auth pages). */
  phoneNav?: boolean;
}) {
  const isColdLanding = coldLanding ?? (pathname === "/" && !signedIn);
  const foundryHome = home ?? (signedIn ? "/workspace" : "/");
  const showDesktopRail = desktopRail ?? (isColdLanding ? false : rail);
  const showPhoneNav = phoneNav ?? (isColdLanding ? false : rail);
  const signIn = authenticationPath("/sign-in", "foundry"),
    signUp = authenticationPath("/register", "foundry");
  if (isColdLanding) {
    return (
      <ColdMarketingBar
        home={foundryHome}
        alloyHref={alloy}
        signIn={signIn}
        signUp={signUp}
        actions={account}
      />
    );
  }
  const resolvedAlloyBase = alloy || alloyPath("/alloy");
  const activity = resolveCreatorActivity(workspace, content);
  const desktop = foundryDesktopRail({
    pathname,
    signedIn,
    activity,
    alloyBase: resolvedAlloyBase,
    unread,
    unreadError
  });
  const mobile = foundryMobileNav({ pathname, signedIn, activity });
  const sectionLabel = sectionLabelFor(pathname, signedIn);
  return (
    <>
      <FamilyBar
        app="foundry"
        home={foundryHome}
        alloyHref={alloy}
        alloyUnread={unread}
        alloyUnreadError={unreadError}
        railToggle={showDesktopRail || showPhoneNav}
        sectionLabel={sectionLabel}
        search={<PlatformSearch app="foundry" />}
        actions={account ?? <FamilyBarSignedOut signIn={signIn} signUp={signUp} />}
      />
      {showDesktopRail && (
        <AppRail
          className="foundry-rail"
          label="Foundry"
          groups={desktop.groups}
          footerLinks={desktop.footerLinks}
          settings={desktop.settings}
          mobileDrawer={showPhoneNav}
        />
      )}
      {showPhoneNav && (
        <PhoneNav
          app="foundry"
          label="Foundry"
          tabs={mobile.tabs}
          groups={mobile.groups}
          account={
            drawerAccount ?? (
              <DrawerAccount app="foundry" signedIn={false} signIn={signIn} signUp={signUp} />
            )
          }
        />
      )}
    </>
  );
}
