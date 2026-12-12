import type { ReactNode } from "react";
import {
  Books,
  Briefcase,
  Compass,
  FilmSlate,
  Flask,
  Folder,
  GameController,
  GearSix,
  GraduationCap,
  IdentificationCard,
  Play,
  Question,
  ShoppingBag,
  Sparkle,
  SquaresFour,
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
import { publicDestination, workspaceContext, workspaceProjectSection } from "../domain/workspace-navigation";
import type { WorkspaceSummary } from "../services/workspace";
import { isSettingsDestination } from "./AccountLayout";

const icon = (Icon: typeof Briefcase) => <Icon size={20} />;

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
  const section = publicDestination(path);
  if (section) return section;
  if (path === "/pricing") return "/pricing";
  if (/^\/blog(?:\/|$)/.test(path)) return "/blog";
  if (path === "/roadmap") return "/roadmap";
  if (/^\/help(?:\/|$)/.test(path)) return "/help";
  return undefined;
}

/** Desktop left rail: Explore (5 items) + adaptive Workspace pinning Overview, Library & Files,
 * and Profile & Links while auto-promoting active creator areas and tucking unstarted ones under
 * one collapsible Start Creating group. */
function foundryDesktopRail({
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

  const groups: ShellGroup[] = [
    {
      id: "explore",
      label: "Explore",
      items: [
        link("/projects", "Projects", icon(Briefcase)),
        link("/testing", "Testing", icon(Flask)),
        link("/marketplace", "Marketplace", icon(ShoppingBag)),
        link("/learning/courses", "Courses", icon(GraduationCap)),
        link("/people", "People", icon(Users))
      ]
    },
    {
      id: "live",
      label: "Live & Play",
      items: [
        link("/live", "Live Streams", icon(Play)),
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
      id: "workspace",
      label: "Workspace",
      items: [
        link("/workspace", "Overview", icon(SquaresFour)),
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
      label: "Browse",
      items: [
        link("/people", "People", icon(Users)),
        ...(signedIn ? [link("/learning/courses", "Courses", icon(GraduationCap))] : [])
      ]
    },
    {
      id: "mobile-live",
      label: "Live & Play",
      items: [
        link("/live", "Live Streams", icon(Play)),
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
      id: "mobile-workspace",
      label: "Workspace",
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
      label: "Foundry",
      items: [link("/pricing", "Pricing", icon(Tag))]
    });
  } else {
    groups.push({
      id: "mobile-more",
      label: "Foundry",
      items: [
        link("/pricing", "Pricing", icon(Tag)),
        link("/help/foundry/how-it-works", "How It Works", icon(Compass)),
        link("/help", "Help", icon(Question))
      ]
    });
  }

  return { tabs, groups };
}

/** Foundry's shell around every page but the standalone ones: the family bar, the desktop rail
 * and, on phones, a lean bottom tab bar and More drawer. */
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
  const activity = resolveCreatorActivity(workspace, content);
  const desktop = foundryDesktopRail({ pathname, signedIn, activity });
  const mobile = foundryMobileNav({ pathname, signedIn, activity });
  return (
    <>
      <FamilyBar
        app="foundry"
        home={foundryHome}
        alloyHref={alloy}
        alloyUnread={unread}
        alloyUnreadError={unreadError}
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
        />
      )}
      {showPhoneNav && (
        <PhoneNav
          app="foundry"
          label="Foundry"
          tabs={mobile.tabs}
          groups={mobile.groups}
          account={drawerAccount ?? <DrawerAccount app="foundry" signedIn={false} signIn={signIn} signUp={signUp} />}
        />
      )}
    </>
  );
}
