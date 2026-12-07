import type { ReactNode } from "react";
import {
  Books,
  Briefcase,
  ChartLine,
  Compass,
  Folder,
  GameController,
  GearSix,
  GraduationCap,
  House,
  IdentificationCard,
  Notebook,
  Question,
  ShoppingBag,
  SquaresFour,
  Storefront,
  Tag,
  Users,
  Wallet
} from "@/components/icons";
import { FamilyBar, FamilyBarSignedOut } from "../components/FamilyBar";
import { PlatformSearch } from "../components/search/PlatformSearch";
import { AppRail } from "../components/shell/AppRail";
import { PhoneNav } from "../components/shell/PhoneNav";
import { DrawerAccount } from "../components/shell/AccountMenu";
import type { ShellGroup, ShellLinkItem } from "../components/shell/ShellLink";
import { authenticationPath } from "../domain/application";
import { publicDestination, workspaceContext, workspaceProjectSection } from "../domain/workspace-navigation";
import { isSettingsDestination } from "./AccountLayout";

const icon = (Icon: typeof House) => <Icon size={20} />;

/** The rail's destination for a path: maps consolidated sub-routes cleanly to their parent rail item. */
function currentDestination(pathname: string, signedIn: boolean) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (signedIn) {
    if (isSettingsDestination(path)) return "/workspace/settings";
    if (path === "/workspace/business-card") return "/workspace/business-card";
    if (
      path === "/workspace/publishing" ||
      path === "/workspace/link-hub" ||
      path === "/workspace/proposals" ||
      path.startsWith("/workspace/portfolio/") ||
      path.startsWith("/workspace/editor/portfolios/")
    )
      return "/workspace/publishing";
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
  if (/^\/jams(?:\/|$)/.test(path)) return "/jams";
  if (/^\/blog(?:\/|$)/.test(path)) return "/blog";
  if (path === "/roadmap") return "/roadmap";
  if (/^\/help(?:\/|$)/.test(path)) return "/help";
  return undefined;
}

/** Desktop left rail: fixed 3-group hierarchy (12-13 links signed-in), never mutating on Settings. */
function foundryDesktopRail({
  pathname,
  signedIn
}: {
  pathname: string;
  signedIn: boolean;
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
        link("/", "Home", icon(House)),
        link("/projects", "Projects", icon(Briefcase)),
        link("/people", "People", icon(Users)),
        link("/marketplace", "Marketplace", icon(ShoppingBag)),
        link("/learning", "Learning", icon(GraduationCap)),
        link("/jams", "Game Jams", icon(GameController))
      ]
    }
  ];

  if (signedIn) {
    groups.push({
      id: "workspace",
      label: "Workspace",
      items: [
        link("/workspace", "Overview", icon(SquaresFour)),
        link("/workspace/projects", "My Projects", icon(Folder)),
        link("/workspace/store", "My Store", icon(Storefront)),
        link("/workspace/business-card", "Business Card", icon(IdentificationCard)),
        link("/workspace/publishing", "Portfolio & Bio", icon(Notebook)),
        link("/workspace/library", "Library & Files", icon(Books)),
        link("/workspace/analytics", "Analytics", icon(ChartLine))
      ]
    });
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

/** Lean mobile companion navigation: 4 bottom tabs + a short, zero-duplicate More drawer
 * tailored for browsing, quick replies, Business Card QR sharing, and account basics. */
function foundryMobileNav({
  pathname,
  signedIn
}: {
  pathname: string;
  signedIn: boolean;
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
        link("/", "Home", icon(House)),
        link("/projects", "Projects", icon(Briefcase)),
        link("/marketplace", "Market", icon(ShoppingBag)),
        link("/workspace", "Workspace", icon(SquaresFour), {
          current: path === "/workspace" ? "page" : path.startsWith("/workspace/") ? "true" : undefined
        })
      ]
    : [
        link("/", "Home", icon(House)),
        link("/projects", "Projects", icon(Briefcase)),
        link("/marketplace", "Market", icon(ShoppingBag)),
        link("/learning", "Learning", icon(GraduationCap))
      ];

  const groups: ShellGroup[] = [
    {
      id: "mobile-browse",
      label: "Browse",
      items: [
        link("/people", "People", icon(Users)),
        ...(signedIn ? [link("/learning", "Learning", icon(GraduationCap))] : []),
        link("/jams", "Game Jams", icon(GameController))
      ]
    }
  ];

  if (signedIn) {
    groups.push(
      {
        id: "mobile-quick",
        label: "Quick Access",
        items: [
          link("/workspace/business-card", "Business Card", icon(IdentificationCard)),
          link("/workspace/projects", "My Projects", icon(Folder)),
          link("/workspace/library", "Library & Saved", icon(Books))
        ]
      },
      {
        id: "mobile-account",
        label: "Account",
        items: [
          link("/workspace/billing", "Billing & Plans", icon(Wallet)),
          link("/workspace/settings", "Settings", icon(GearSix))
        ]
      }
    );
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
  account,
  drawerAccount,
  alloy,
  unread = 0,
  unreadError,
  notificationCount: _notificationCount,
  content: _content = false,
  rail = true
}: {
  pathname: string;
  signedIn?: boolean;
  /** The bar's member controls (HeaderAccount); a visitor gets Sign In and Sign Up. */
  account?: ReactNode;
  /** The account section of the phone drawer. */
  drawerAccount?: ReactNode;
  alloy?: string;
  unread?: number;
  unreadError?: string;
  /** Kept for caller compatibility; notifications live in the top header bell. */
  notificationCount?: number;
  /** Kept for caller compatibility; content tools live under My Store. */
  content?: boolean;
  /** Sign-in pages keep the bar and leave the rail out. */
  rail?: boolean;
}) {
  const desktop = foundryDesktopRail({ pathname, signedIn });
  const mobile = foundryMobileNav({ pathname, signedIn });
  const signIn = authenticationPath("/sign-in", "foundry"),
    signUp = authenticationPath("/register", "foundry");
  return (
    <>
      <FamilyBar
        app="foundry"
        home="/"
        alloyHref={alloy}
        alloyUnread={unread}
        alloyUnreadError={unreadError}
        search={<PlatformSearch app="foundry" />}
        actions={account ?? <FamilyBarSignedOut signIn={signIn} signUp={signUp} />}
      />
      {rail && (
        <>
          <AppRail
            className="foundry-rail"
            label="Foundry"
            groups={desktop.groups}
            footerLinks={desktop.footerLinks}
            settings={desktop.settings}
          />
          <PhoneNav
            app="foundry"
            label="Foundry"
            tabs={mobile.tabs}
            groups={mobile.groups}
            account={drawerAccount ?? <DrawerAccount app="foundry" signedIn={false} signIn={signIn} signUp={signUp} />}
          />
        </>
      )}
    </>
  );
}
