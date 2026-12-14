import type { ReactNode } from "react";
import {
  Briefcase,
  Compass,
  Cube,
  Flask,
  GameController,
  GearSix,
  Globe,
  GraduationCap,
  Play,
  Pulse,
  Question,
  ShoppingBag,
  SignIn,
  SquaresFour,
  Stack,
  Tag,
  Trophy,
  Users,
  UsersThree
} from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { ColdMarketingBar, FamilyBar, FamilyBarSignedOut } from "../components/FamilyBar";
import { FoundryMark } from "../components/FoundryBrand";
import { PlatformSearch } from "../components/search/PlatformSearch";
import { DrawerAccount } from "../components/shell/AccountMenu";
import { AppRail } from "../components/shell/AppRail";
import { PhoneNav } from "../components/shell/PhoneNav";
import type { ShellBreadcrumbSegment } from "../components/shell/shellContext";
import type { ShellApp, ShellGroup, ShellLinkItem } from "../components/shell/ShellLink";
import { authenticationPath } from "../domain/application";
import { publicDestination, workspaceContext } from "../domain/workspace-navigation";
import type { WorkspaceSummary } from "../services/workspace";
import { isSettingsDestination } from "./AccountLayout";

const icon = (Icon: typeof Briefcase) => <Icon size={15} />;

function activeAppForPath(pathname: string): ShellApp {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (/^\/alloy(?:\/|$)/.test(path)) return "alloy";
  if (/^\/glint\/studio(?:\/|$)/.test(path)) return "studio";
  if (/^\/glint(?:\/|$)/.test(path)) return "glint";
  return "foundry";
}

/** Maps any unified single-domain pathname to its active item in the 4-group left siderail. */
function currentDestination(pathname: string, signedIn: boolean): string | undefined {
  const path = pathname.replace(/\/+$/, "") || "/";

  // Alloy routes
  if (/^\/alloy(?:\/|$)/.test(path)) {
    if (/^\/alloy\/(?:pulse|home|share|posts)(?:\/|$)/.test(path)) return "/alloy/pulse";
    if (path === "/alloy/communities") return "/alloy/communities";
    return "/alloy";
  }

  // Glint routes
  if (/^\/glint(?:\/|$)/.test(path)) {
    if (/^\/glint\/jams(?:\/|$)/.test(path)) return "/glint/jams";
    if (/^\/glint\/rooms(?:\/|$)/.test(path)) return "/glint/rooms";
    if (/^\/glint\/studio(?:\/|$)/.test(path)) return "/glint/studio";
    return "/glint";
  }

  // Signed-in studio routes
  if (signedIn) {
    if (isSettingsDestination(path)) return "/workspace/settings";
    if (
      path === "/workspace" ||
      path.startsWith("/workspace/") ||
      path === "/business-card" ||
      path === "/testing/me" ||
      path === "/projects/new" ||
      /^\/projects\/[^/]+\/edit$/.test(path) ||
      path.startsWith("/manage/") ||
      Boolean(workspaceContext(path))
    ) {
      return "/workspace";
    }
  }

  if (path === "/") return "/";
  if (path === "/discover") return signedIn ? "/" : "/discover";
  if (/^\/(?:creator|watch|channel|live|showdowns|build-together|series|sprints|kits)(?:\/|$)/.test(path)) {
    return "/creator";
  }
  const section = publicDestination(path);
  if (section === "/learning/courses") return "/marketplace";
  if (section) return section;
  if (path === "/pricing") return "/pricing";
  return undefined;
}

/** Route-derived default breadcrumbs for the slim 48px unified top bar. Pages can push deeper
 * trails (e.g. Alloy / Hubs / Tidewater) via useShellBreadcrumb(). */
export function breadcrumbsForPath(
  pathname: string,
  signedIn: boolean
): readonly ShellBreadcrumbSegment[] {
  const path = pathname.replace(/\/+$/, "") || "/";

  // Alloy
  if (/^\/alloy(?:\/|$)/.test(path)) {
    if (/^\/alloy\/(?:pulse|home|share|posts)(?:\/|$)/.test(path)) {
      return [{ label: "Alloy", href: "/alloy" }, { label: "Pulse" }];
    }
    if (path === "/alloy/communities") {
      return [{ label: "Alloy", href: "/alloy" }, { label: "Explore Hubs" }];
    }
    if (path === "/alloy/communities/new") {
      return [
        { label: "Alloy", href: "/alloy" },
        { label: "Hubs", href: "/alloy" },
        { label: "New Hub" }
      ];
    }
    if (/^\/alloy\/messages(?:\/|$)/.test(path)) {
      return [{ label: "Alloy", href: "/alloy" }, { label: "Messages" }];
    }
    if (/^\/alloy\/amity(?:\/|$)/.test(path)) {
      return [{ label: "Alloy", href: "/alloy" }, { label: "Amity AI" }];
    }
    if (/^\/alloy\/people(?:\/|$)/.test(path)) {
      return [{ label: "Alloy", href: "/alloy" }, { label: "Creators" }];
    }
    if (/^\/alloy\/settings(?:\/|$)/.test(path)) {
      return [{ label: "Alloy", href: "/alloy" }, { label: "Settings" }];
    }
    return [{ label: "Alloy", href: "/alloy" }, { label: "Hubs" }];
  }

  // Glint
  if (/^\/glint(?:\/|$)/.test(path)) {
    if (/^\/glint\/jams(?:\/|$)/.test(path)) {
      return [{ label: "Glint", href: "/glint" }, { label: "Game Jams" }];
    }
    if (/^\/glint\/rooms(?:\/|$)/.test(path)) {
      return [{ label: "Glint", href: "/glint" }, { label: "Rooms" }];
    }
    if (/^\/glint\/studio(?:\/|$)/.test(path)) {
      return [{ label: "Glint", href: "/glint" }, { label: "Studio & SDK" }];
    }
    if (/^\/glint\/library(?:\/|$)/.test(path)) {
      return [{ label: "Glint", href: "/glint" }, { label: "Library" }];
    }
    if (/^\/glint\/glint-pass(?:\/|$)/.test(path)) {
      return [{ label: "Glint", href: "/glint" }, { label: "Player Pass" }];
    }
    return [{ label: "Glint", href: "/glint" }, { label: "Arcade" }];
  }

  // Your studio
  if (
    path === "/workspace" ||
    path.startsWith("/workspace/") ||
    path === "/business-card" ||
    path === "/testing/me" ||
    (signedIn && path.startsWith("/manage/"))
  ) {
    if (isSettingsDestination(path)) {
      return [{ label: "Your studio", href: "/workspace" }, { label: "Settings" }];
    }
    if (
      path === "/workspace/profile" ||
      path === "/business-card" ||
      path === "/workspace/publishing" ||
      path === "/workspace/link-hub" ||
      path.startsWith("/workspace/portfolio/")
    ) {
      return [{ label: "Your studio", href: "/workspace" }, { label: "Profile" }];
    }
    if (path === "/workspace/testing" || path === "/testing/me") {
      return [{ label: "Your studio", href: "/workspace" }, { label: "Tests" }];
    }
    if (path === "/workspace/channel" || path.startsWith("/workspace/channel/")) {
      return [{ label: "Your studio", href: "/workspace" }, { label: "Channel" }];
    }
    if (/^\/workspace\/(?:store|storefront|courses|marketplace)(?:\/|$)/.test(path)) {
      return [{ label: "Your studio", href: "/workspace" }, { label: "Store" }];
    }
    if (/^\/workspace\/(?:library|files|saved|learning)(?:\/|$)/.test(path)) {
      return [{ label: "Your studio", href: "/workspace" }, { label: "Library" }];
    }
    if (
      /^\/workspace\/(?:projects|recruitment|applications|invitations|offers)(?:\/|$)/.test(
        path
      ) ||
      path.startsWith("/manage/")
    ) {
      return [{ label: "Your studio", href: "/workspace" }, { label: "Projects" }];
    }
    if (path === "/workspace/notifications") {
      return [{ label: "Your studio", href: "/workspace" }, { label: "Notifications" }];
    }
    return [{ label: "Your studio", href: "/workspace" }, { label: "Workspace" }];
  }

  // Foundry public & community routes
  if (path === "/" || path === "/discover") {
    return [{ label: "Foundry", href: "/" }, { label: "Discover" }];
  }
  if (/^\/projects(?:\/|$)/.test(path) || path.startsWith("/manage/")) {
    return [{ label: "Foundry", href: "/" }, { label: "Projects & Recruiting" }];
  }
  if (/^\/(?:testing|playtest)(?:\/|$)/.test(path)) {
    return [{ label: "Foundry", href: "/" }, { label: "Testing Suite" }];
  }
  if (/^\/(?:marketplace|products|stores)(?:\/|$)/.test(path)) {
    return [{ label: "Foundry", href: "/" }, { label: "Marketplace" }];
  }
  if (/^\/(?:creator|watch|channel|live|showdowns|build-together|series|sprints|kits)(?:\/|$)/.test(path)) {
    return [{ label: "Foundry", href: "/" }, { label: "Live & Play" }];
  }
  if (/^\/people(?:\/|$)/.test(path)) {
    return [{ label: "Foundry", href: "/" }, { label: "Creators" }];
  }
  if (/^\/learning(?:\/|$)/.test(path)) {
    return [{ label: "Foundry", href: "/" }, { label: "Courses" }];
  }
  if (path === "/pricing") return [{ label: "Foundry", href: "/" }, { label: "Pricing" }];
  if (/^\/blog(?:\/|$)/.test(path)) return [{ label: "Foundry", href: "/" }, { label: "Blog" }];
  if (path === "/roadmap") return [{ label: "Foundry", href: "/" }, { label: "Roadmap" }];
  if (/^\/help(?:\/|$)/.test(path)) {
    return [{ label: "Foundry", href: "/" }, { label: "Help & Docs" }];
  }
  if (/^\/sign-in(?:\/|$)/.test(path)) {
    return [{ label: "Foundry", href: "/" }, { label: "Sign in" }];
  }
  if (/^\/register(?:\/|$)/.test(path)) {
    return [{ label: "Foundry", href: "/" }, { label: "Create account" }];
  }
  return [{ label: "Foundry", href: "/" }, { label: "Discover" }];
}

/** Concept 9 unified 4-group collapsible left siderail:
 * 1. FOUNDRY (Discover, Projects & Recruiting, Testing Suite, Marketplace, Live & Play, Creators)
 * 2. ALLOY (Hubs, Pulse, Explore Hubs; all in-app React Router Links)
 * 3. GLINT (Arcade, Game Jams, Rooms, Studio & SDK; all in-app React Router Links)
 * 4. YOUR STUDIO (Workspace & Settings when signed in; subtle Sign in link when signed out)
 * Footer: Pricing + Collapse toggle. All 4 groups fit cleanly in 900px height without clipping. */
function liveStatusBadge(liveCount: number): ShellLinkItem["badge"] {
  if (liveCount > 0) {
    return {
      label: liveCount === 1 ? "LIVE" : `${liveCount} LIVE`,
      tone: "live"
    };
  }
  return {
    label: "In Dev",
    tone: "dev"
  };
}

function unifiedDesktopRail({
  pathname,
  signedIn,
  signIn,
  unread,
  unreadError,
  liveCount
}: {
  pathname: string;
  signedIn: boolean;
  signIn: string;
  unread: number;
  unreadError?: string;
  liveCount: number;
}) {
  const current = currentDestination(pathname, signedIn);
  const path = pathname.replace(/\/+$/, "") || "/";
  const liveBadge = liveStatusBadge(liveCount);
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
      surface: "foundry",
      items: [
        link(signedIn ? "/" : "/discover", "Discover", icon(Compass)),
        link("/projects", "Projects & Recruiting", icon(Briefcase)),
        link("/testing", "Testing Suite", icon(Flask)),
        link("/marketplace", "Marketplace", icon(ShoppingBag)),
        link("/creator", "Live & Play", icon(Play), liveBadge ? { badge: liveBadge } : undefined),
        link("/people", "Creators", icon(Users))
      ]
    },
    {
      id: "alloy",
      label: "Alloy",
      surface: "alloy",
      items: [
        link("/alloy", "Hubs", icon(Stack), {
          count: unread > 0 && !unreadError ? unread : undefined
        }),
        link("/alloy/pulse", "Pulse", icon(Pulse)),
        link("/alloy/communities", "Explore Hubs", icon(Globe))
      ]
    },
    {
      id: "glint",
      label: "Glint",
      surface: "glint",
      items: [
        link("/glint", "Arcade", icon(GameController)),
        link("/glint/jams", "Game Jams", icon(Trophy)),
        link("/glint/rooms", "Rooms", icon(UsersThree)),
        link("/glint/studio", "Studio & SDK", icon(Cube), { surface: "glint-studio" })
      ]
    },
    signedIn
      ? {
          id: "studio",
          label: "Your Studio",
          surface: "foundry",
          items: [
            link("/workspace", "Workspace", icon(SquaresFour)),
            link("/workspace/settings", "Settings", icon(GearSix))
          ]
        }
      : {
          id: "studio",
          label: "Your Studio",
          surface: "foundry",
          items: [
            {
              href: signIn,
              label: "Sign in to Studio",
              icon: icon(SignIn)
            }
          ]
        }
  ];

  const footerLinks = [link("/pricing", "Pricing", icon(Tag), { surface: "foundry" })];

  return { groups, footerLinks };
}

/** Compact mobile bottom navigation (< 960px) + zero-duplicate More drawer across the unified app. */
function unifiedMobileNav({
  pathname,
  signedIn,
  liveCount
}: {
  pathname: string;
  signedIn: boolean;
  liveCount: number;
}) {
  const current = currentDestination(pathname, signedIn);
  const path = pathname.replace(/\/+$/, "") || "/";
  const liveBadge = liveStatusBadge(liveCount);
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
        link("/", "Discover", icon(Compass), { surface: "foundry" }),
        link("/projects", "Projects", icon(Briefcase), { surface: "foundry" }),
        link("/marketplace", "Market", icon(ShoppingBag), { surface: "foundry" }),
        link("/workspace", "Workspace", icon(SquaresFour), {
          surface: "foundry",
          current: path === "/workspace" ? "page" : path.startsWith("/workspace/") ? "true" : undefined
        })
      ]
    : [
        link("/discover", "Discover", icon(Compass), { surface: "foundry" }),
        link("/projects", "Projects", icon(Briefcase), { surface: "foundry" }),
        link("/testing", "Testing", icon(Flask), { surface: "foundry" }),
        link("/marketplace", "Market", icon(ShoppingBag), { surface: "foundry" })
      ];

  const groups: ShellGroup[] = [
    {
      id: "mobile-foundry",
      label: "Foundry",
      surface: "foundry",
      items: [
        ...(signedIn ? [link("/testing", "Testing Suite", icon(Flask))] : []),
        link("/creator", "Live & Play", icon(Play), liveBadge ? { badge: liveBadge } : undefined),
        link("/people", "Creators", icon(Users)),
        link("/learning/courses", "Courses", icon(GraduationCap))
      ]
    },
    {
      id: "mobile-alloy",
      label: "Alloy",
      surface: "alloy",
      items: [
        link("/alloy", "Hubs", icon(Stack)),
        link("/alloy/pulse", "Pulse", icon(Pulse)),
        link("/alloy/communities", "Explore Hubs", icon(Globe))
      ]
    },
    {
      id: "mobile-glint",
      label: "Glint",
      surface: "glint",
      items: [
        link("/glint", "Arcade", icon(GameController)),
        link("/glint/jams", "Game Jams", icon(Trophy)),
        link("/glint/rooms", "Rooms", icon(UsersThree)),
        link("/glint/studio", "Studio & SDK", icon(Cube), { surface: "glint-studio" })
      ]
    },
    {
      id: "mobile-more",
      label: "More",
      surface: "foundry",
      items: signedIn
        ? [link("/pricing", "Pricing", icon(Tag))]
        : [link("/pricing", "Pricing", icon(Tag)), link("/help", "Help & Docs", icon(Question))]
    }
  ];

  return { tabs, groups };
}

/** Concept 9 unified Foundry shell chrome:
 * - Always-on collapsible left siderail (232px expanded, 56px collapsed, 0px Theater Mode,
 *   slide-over drawer on < 960px) with Foundry studio lockup at top and 4 tight groups.
 * - Slim 48px breadcrumb top bar beside the rail (zero duplicated horizontal app logos).
 * - Compact mobile bottom PhoneNav on < 960px. */
export function FoundryHeader({
  pathname,
  signedIn = false,
  home = "/",
  studioName,
  coldLanding,
  account,
  drawerAccount,
  alloy: _alloy,
  unread = 0,
  unreadError,
  liveCount = 0,
  notificationCount: _notificationCount,
  content: _content = false,
  workspace: _workspace,
  rail = true,
  desktopRail,
  phoneNav
}: {
  pathname: string;
  signedIn?: boolean;
  /** Where the Foundry brand mark leads. Defaults to "/" (Discover). */
  home?: string;
  /** Optional signed-in member or studio name shown as a subtle subline under Foundry in the rail. */
  studioName?: string;
  /** Minimal calm marketing top bar without left rail or bottom tabs. Defaults to true on signed-out `/`. */
  coldLanding?: boolean;
  /** The bar's member controls (HeaderAccount); a visitor gets Sign in and Start free. */
  account?: ReactNode;
  /** The account section of the phone drawer. */
  drawerAccount?: ReactNode;
  /** Kept for caller compatibility; Alloy always routes single-domain under /alloy. */
  alloy?: string;
  unread?: number;
  unreadError?: string;
  /** Number of active live streams/showdowns. Renders no badge when 0. */
  liveCount?: number;
  /** Kept for caller compatibility; notifications live in the top header bell. */
  notificationCount?: number;
  /** Kept for caller compatibility. */
  content?: boolean;
  /** Kept for caller compatibility. */
  workspace?: WorkspaceSummary;
  /** Shorthand default for both `desktopRail` and `phoneNav` when neither is passed explicitly. */
  rail?: boolean;
  /** Desktop left rail visibility (true across all routes except authentication pages). */
  desktopRail?: boolean;
  /** Mobile bottom tab bar and slide-over drawer visibility (false on authentication pages). */
  phoneNav?: boolean;
}) {
  const isColdLanding = coldLanding ?? (pathname === "/" && !signedIn);
  const activeApp = activeAppForPath(pathname);
  const showDesktopRail = desktopRail ?? (isColdLanding ? false : rail);
  const showPhoneNav = phoneNav ?? (isColdLanding ? false : rail);
  const signIn = authenticationPath("/sign-in", "foundry"),
    signUp = authenticationPath("/register", "foundry");

  if (isColdLanding) {
    return (
      <ColdMarketingBar
        home={home}
        signIn={signIn}
        signUp={signUp}
        actions={account}
      />
    );
  }

  const desktop = unifiedDesktopRail({
    pathname,
    signedIn,
    signIn,
    unread,
    unreadError,
    liveCount
  });
  const mobile = unifiedMobileNav({ pathname, signedIn, liveCount });
  const breadcrumbs = breadcrumbsForPath(pathname, signedIn);

  const brandHead = (
    <Link
      className="app-rail-brand"
      to={home}
      prefetch="intent"
      aria-label="Foundry Home"
      title={studioName ? `Foundry · ${studioName}` : "Foundry"}
    >
      <FoundryMark className="app-rail-brand-mark" decorative />
      <span className="app-rail-brand-copy">
        <span className="app-rail-brand-name">Foundry</span>
        {signedIn && studioName && <span className="app-rail-brand-sub">{studioName}</span>}
      </span>
    </Link>
  );

  return (
    <>
      {showDesktopRail && (
        <AppRail
          className="foundry-rail"
          label="Foundry"
          head={brandHead}
          drawerHead={brandHead}
          groups={desktop.groups}
          footerLinks={desktop.footerLinks}
          mobileDrawer={showPhoneNav}
        />
      )}
      <FamilyBar
        app={activeApp}
        home={home}
        hasRail={showDesktopRail}
        railToggle={showDesktopRail || showPhoneNav}
        breadcrumbs={breadcrumbs}
        search={<PlatformSearch app={activeApp} disableCommandK={activeApp === "alloy"} />}
        actions={account ?? <FamilyBarSignedOut signIn={signIn} signUp={signUp} />}
      />
      {showPhoneNav && (
        <PhoneNav
          app={activeApp}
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
