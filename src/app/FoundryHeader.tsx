import type { ReactNode } from "react";
import {
  Bell,
  BookmarkSimple,
  BookOpen,
  Books,
  Briefcase,
  ChartLine,
  Compass,
  File,
  Flag,
  Folder,
  FolderOpen,
  GameController,
  Gear,
  GearSix,
  GraduationCap,
  House,
  IdentificationCard,
  Megaphone,
  Notebook,
  Question,
  ShieldCheck,
  ShoppingBag,
  Signature,
  Sparkle,
  SquaresFour,
  Storefront,
  Tag,
  UserCircle,
  Users,
  UsersThree,
  Wallet
} from "@/components/icons";
import { FamilyBar, FamilyBarSignedOut } from "../components/FamilyBar";
import { PlatformSearch } from "../components/search/PlatformSearch";
import { AppRail } from "../components/shell/AppRail";
import { PhoneNav } from "../components/shell/PhoneNav";
import { DrawerAccount } from "../components/shell/AccountMenu";
import type { ShellGroup, ShellLinkItem } from "../components/shell/ShellLink";
import { authenticationPath } from "../domain/application";
import { glintUrl } from "../domain/origins";
import { publicDestination, workspaceContext, workspaceProjectSection } from "../domain/workspace-navigation";
import { isAccountDestination } from "./AccountLayout";

const icon = (Icon: typeof House) => <Icon size={20} />;

/** The rail's destination for a path: a member's own area while working in it, otherwise the
 * public section, guide or page it belongs to. */
function currentDestination(pathname: string, signedIn: boolean) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (signedIn) {
    if (isAccountDestination(pathname))
      return pathname.startsWith("/workspace/portfolio/") ? "/workspace/publishing" : path;
    if (workspaceProjectSection(pathname) === "recruitment") return "/workspace/recruitment";
    const context = path === "/workspace" ? "/workspace" : workspaceContext(pathname);
    if (context) return context;
    if (/^\/workspace\//.test(path)) return path;
  }
  if (path === "/") return "/";
  const section = publicDestination(pathname);
  if (section) return section;
  if (/^\/blog(?:\/|$)/.test(path)) return "/blog";
  if (path === "/roadmap") return "/roadmap";
  if (/^\/help(?:\/|$)/.test(path)) return "/help";
  return undefined;
}

/** Foundry's rail: Discover for everyone, a member's Workspace (and, on a settings page, the
 * settings), then More. */
function foundryRail({
  pathname,
  signedIn,
  notificationCount,
  content
}: {
  pathname: string;
  signedIn: boolean;
  notificationCount?: number;
  content: boolean;
}) {
  const current = currentDestination(pathname, signedIn);
  const path = pathname.replace(/\/+$/, "") || "/";
  const link = (href: string, label: string, glyph: ReactNode, extra: Partial<ShellLinkItem> = {}): ShellLinkItem => ({
    href,
    label,
    icon: glyph,
    prefetch: true,
    current: current === href ? (path === href ? "page" : "true") : undefined,
    ...extra
  });
  const groups: ShellGroup[] = [
    {
      id: "discover",
      label: "Discover",
      items: [
        link("/", "Home", icon(House)),
        link("/projects", "Projects", icon(Briefcase)),
        link("/people", "People", icon(Users)),
        link("/marketplace", "Marketplace", icon(ShoppingBag)),
        link("/learning", "Learning", icon(GraduationCap))
      ]
    }
  ];
  if (signedIn) {
    groups.push(
      {
        id: "workspace",
        label: "Workspace",
        items: [
          link("/workspace", "Overview", icon(SquaresFour)),
          link("/workspace/notifications", "Notifications", icon(Bell), { count: notificationCount }),
          link("/workspace/projects", "Projects", icon(Folder)),
          link("/workspace/recruitment", "Recruitment", icon(UsersThree)),
          link("/workspace/learning", "Learning Activity", icon(BookOpen)),
          link("/workspace/files", "My Files", icon(File))
        ]
      },
      {
        id: "creator",
        label: "Creator Studio",
        items: [
          link("/workspace/store", "My Store", icon(Storefront)),
          link("/workspace/toolkit", "Creator Toolkit", icon(Sparkle)),
          ...(content || current === "/workspace/creator"
            ? [link("/workspace/creator", "Your Content", icon(FolderOpen))]
            : []),
          link("/workspace/analytics", "Analytics", icon(ChartLine)),
          { href: glintUrl("/studio"), label: "Glint Studio", icon: icon(GameController), crossApp: true }
        ]
      },
      {
        id: "library",
        label: "Library & Saved",
        items: [
          link("/workspace/library", "Library", icon(Books)),
          link("/workspace/saved", "Bookmarks", icon(BookmarkSimple))
        ]
      }
    );
    // Settings live behind the rail's Settings link and the account menu; their own pages list them.
    if (isAccountDestination(pathname))
      groups.push(
        {
          id: "presence",
          label: "Builder Presence",
          items: [
            link("/workspace/settings", "Profile & Privacy", icon(UserCircle)),
            link("/workspace/publishing", "Portfolio Publishing", icon(Notebook)),
            link("/workspace/business-card", "Business Card", icon(IdentificationCard))
          ]
        },
        {
          id: "account",
          label: "Account",
          items: [
            link("/workspace/account", "Account & Sign-In", icon(Gear)),
            link("/workspace/security", "Security", icon(ShieldCheck)),
            link("/workspace/billing", "Billing & Usage", icon(Wallet)),
            link("/workspace/notifications/preferences", "Notification Preferences", icon(Bell)),
            link("/workspace/agents", "AI Agents", icon(Sparkle)),
            link("/workspace/agreements", "Agreements", icon(Signature))
          ]
        }
      );
  }
  groups.push({
    id: "more",
    label: "More",
    items: [
      link("/help/foundry/how-it-works", "How It Works", icon(Compass)),
      link("/pricing", "Pricing", icon(Tag)),
      link("/jams", "Game Jams", icon(GameController)),
      link("/help", "Help", icon(Question)),
      link("/blog", "Blog", icon(Notebook)),
      link("/news", "News", icon(Megaphone)),
      link("/roadmap", "Roadmap", icon(Flag))
    ]
  });
  const settings = signedIn
    ? {
        href: "/workspace/settings",
        label: "Settings",
        icon: icon(GearSix),
        prefetch: true,
        current: isAccountDestination(pathname) ? ("true" as const) : undefined
      }
    : undefined;
  const tab = (href: string) => groups[0].items.find(item => item.href === href)!;
  return { groups, settings, tabs: ["/", "/projects", "/marketplace", "/learning"].map(tab) };
}

/** Foundry's shell around every page but the standalone ones: the family bar, the rail and, on
 * phones, the tab bar with More. The edge renders it too (worker/, publicPresentation.tsx) for a
 * visitor, so its first render must match for any account. */
export function FoundryHeader({
  pathname,
  signedIn = false,
  account,
  drawerAccount,
  alloy,
  unread = 0,
  unreadError,
  notificationCount,
  content = false,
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
  /** Unread notifications, shown on the rail's Notifications. */
  notificationCount?: number;
  /** Whether the member has a content area (Your Content). */
  content?: boolean;
  /** Sign-in pages keep the bar and leave the rail out. */
  rail?: boolean;
}) {
  const navigation = foundryRail({ pathname, signedIn, notificationCount, content });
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
          <AppRail className="foundry-rail" label="Foundry" groups={navigation.groups} settings={navigation.settings} />
          <PhoneNav
            app="foundry"
            label="Foundry"
            tabs={navigation.tabs}
            groups={
              navigation.settings
                ? [...navigation.groups, { id: "settings", label: "Settings", items: [navigation.settings] }]
                : navigation.groups
            }
            account={drawerAccount ?? <DrawerAccount app="foundry" signedIn={false} signIn={signIn} signUp={signUp} />}
          />
        </>
      )}
    </>
  );
}
