import { HOME_TITLE, informationMetadata } from "../content/information-metadata";
import { paginationSuffix } from "./seo";

const words = (value: string) =>
  value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, letter => letter.toUpperCase());
const workspace: Record<string, string> = {
  settings: "Your Profile",
  account: "Account & Sign-In",
  security: "Security",
  notifications: "Notifications",
  billing: "Billing & Plans",
  agents: "Developers & AI",
  publishing: "Presence",
  "link-hub": "Link-in-Bio",
  testing: "My Tests",
  portfolio: "Portfolio Editor",
  projects: "Projects",
  recruitment: "Recruitment",
  saved: "Bookmarks",
  following: "Following",
  files: "My Files",
  library: "Your Library",
  learning: "Learning Activity",
  channel: "My Channel",
  creator: "Your Content",
  storefront: "Storefront",
  store: "My Store",
  "marketplace-support": "Product Support",
  searches: "Saved Searches",
  teams: "Your Hubs",
  updates: "Activity",
  analytics: "Analytics"
};
export const brandedTitle = (label: string) =>
  label === "Foundry" || label === HOME_TITLE || label.endsWith(" | Foundry")
    ? label
    : `${label} | Foundry`;

/** Route-only labels never expose a private entity before its current read is authorized. */
export function foundryPageLabel(path: string, search = ""): string {
  const parts = path.split("/").filter(Boolean),
    params = new URLSearchParams(search);
  if (!parts.length) return HOME_TITLE;
  if (informationMetadata[path])
    return informationMetadata[path].title + paginationSuffix(path, search);
  if (path === "/workspace/notifications/preferences") return "Notification Preferences";
  if (parts[0] === "workspace") {
    const page = workspace[parts[1]] || words(parts[1] || "Workspace");
    const tab = params.get("tab") || params.get("collection");
    const section =
      tab === "portfolio" && parts[1] === "settings" ? "Work Samples" : tab ? words(tab) : "";
    return section ? `${section} · ${page}` : page;
  }
  if (path === "/discover") return "Discover";
  if (path === "/welcome") return "Get Started";
  if (parts[0] === "search") return "Search Foundry";
  if (parts[0] === "manage") return `${words(parts[2] || "Overview")} · Project Management`;
  if (path === "/projects/new") return "Create a Project";
  if (parts[0] === "projects" && parts[2] === "edit") return "Edit Project";
  if (parts[0] === "projects" && parts[2] === "roles") return "Project Role";
  if (parts[0] === "projects") return "Project";
  if (parts[0] === "people") return "Profile";
  if (path === "/marketplace/cart") return "Your Cart";
  if (path === "/marketplace/sell") return "Start Selling";
  if (parts[0] === "marketplace") return parts[1] === "products" ? "Product" : "Marketplace";
  if (parts[0] === "stores") return "Storefront";
  if (parts[0] === "portfolio") return "Portfolio";
  if (path === "/business-card") return "3D Business Card Studio";
  if (parts[0] === "card") return "Business Card";
  if (parts[0] === "testing") return parts[1] === "new" ? "Post a Test Request" : "UX Testing";
  if (parts[0] === "playtest") return parts[1] === "compare" ? "Playtest Comparison" : "Player 0 Playtest Report";
  if (parts[0] === "creator") return "Watch";
  if (parts[0] === "watch") return parts[1] ? "Watch Video" : "Watch";
  if (parts[0] === "channel") return parts[1] ? `@${parts[1]} · Channel` : "Channel";
  if (parts[0] === "live") return "Code with Me";
  if (parts[0] === "build-together") return "Build Together";
  if (parts[0] === "showdowns") return parts[1] ? "Live Build Showdown" : "Showdowns";
  if (parts[0] === "series") return parts[1] ? "Episodic Series" : "Weekly Episodes";
  if (parts[0] === "sprints") return parts[1] ? "Micro-Sprint" : "Micro-Sprints";
  if (parts[0] === "links") return "Links";
  if (parts[0] === "review") return "Client Review Portal";
  if (parts[0] === "blog") return parts[1] ? "Blog Post" : "Blog";
  if (parts[0] === "help") return parts[2] ? "Help Article" : "Help";
  if (parts[0] === "learning") {
    if (parts[1] === "courses")
      return parts[4]
        ? parts[3] === "tests"
          ? "Course Assessment"
          : "Course Lesson"
        : "Course Overview";
    if (parts[1] === "resources") return "Resource";
    return "Courses";
  }
  const auth: Record<string, string> = {
    "sign-in": parts[1] === "mfa" ? "Verify Sign-In" : "Sign In",
    register: "Create an Account",
    "verify-email": "Verify Email",
    "forgot-password": "Password Recovery",
    "reset-password": "Reset Password"
  };
  return auth[parts[0]] || words(parts[0]);
}
