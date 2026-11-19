import { HOME_TITLE, informationMetadata } from "../content/information-metadata";
import { RESOURCE_TYPES } from "./learning";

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
  billing: "Billing & Project Bids",
  publishing: "Portfolio Publishing",
  portfolio: "Portfolio Editor",
  projects: "Projects",
  recruitment: "Recruitment",
  saved: "Bookmarks",
  following: "Following",
  files: "My Files",
  library: "Your Library",
  learning: "Learning Activity",
  creator: "Your Content",
  storefront: "Storefront",
  store: "My Store",
  "marketplace-support": "Product Support",
  searches: "Saved Searches",
  teams: "Your Hubs",
  updates: "Activity",
  compare: "Compare Profiles",
  analytics: "Analytics"
};
export const brandedTitle = (label: string) =>
  label === "Foundry" || label === HOME_TITLE || label.endsWith(" | Foundry") ? label : `${label} | Foundry`;

/** Route-only labels never expose a private entity before its current read is authorized. */
export function foundryPageLabel(path: string, search = ""): string {
  const parts = path.split("/").filter(Boolean),
    params = new URLSearchParams(search);
  if (!parts.length) return HOME_TITLE;
  if (informationMetadata[path]) return informationMetadata[path].title;
  if (path === "/learning")
    return RESOURCE_TYPES.some(({ value }) => value === params.get("kind"))
      ? "Resources"
      : "Courses";
  if (path === "/workspace/notifications/preferences") return "Notification Preferences";
  if (parts[0] === "workspace") {
    const page = workspace[parts[1]] || words(parts[1] || "Workspace");
    const tab = params.get("tab") || params.get("collection");
    const section =
      tab === "portfolio" && parts[1] === "settings" ? "Work Samples" : tab ? words(tab) : "";
    return section ? `${section} · ${page}` : page;
  }
  if (parts[0] === "manage") return `${words(parts[2] || "Overview")} · Project Management`;
  if (parts[0] === "administration")
    return `${words(params.get("tab") || params.get("collection") || "Overview")} · Administration`;
  if (path === "/moderation") return `${words(params.get("filter") || "Reports")} · Moderation`;
  if (path === "/projects/new") return "Create a Project";
  if (parts[0] === "projects" && parts[2] === "edit") return "Edit Project";
  if (parts[0] === "projects" && parts[2] === "roles") return "Project Role";
  if (parts[0] === "projects") return parts[1] ? "Project" : "Projects";
  if (parts[0] === "people") return parts[1] ? "Profile" : "People";
  if (path === "/marketplace/cart") return "Your Cart";
  if (path === "/marketplace/sell") return "Start Selling";
  if (parts[0] === "marketplace") return parts[1] === "products" ? "Product" : "Marketplace";
  if (parts[0] === "stores") return "Storefront";
  if (parts[0] === "portfolio") return "Portfolio";
  if (parts[0] === "card") return "Business Card";
  if (parts[0] === "crews") return parts[1] ? "Hub" : "Hubs";
  if (parts[0] === "learning") {
    if (parts[1] === "courses")
      return parts[4]
        ? parts[3] === "tests"
          ? "Course Assessment"
          : "Course Lesson"
        : parts[2]
          ? "Course Overview"
          : "Courses";
    if (["resources", "sessions", "challenges"].includes(parts[1]))
      return parts[2]
        ? parts[1] === "sessions"
          ? "Session or Challenge"
          : "Resource"
        : words(parts[1]);
    return "Learning Resource";
  }
  const auth: Record<string, string> = {
    "sign-in": parts[1] === "mfa" ? "Verify Sign-In" : "Sign In",
    register: "Create an Account",
    "verify-email": "Verify Email",
    "forgot-password": "Password Recovery",
    "reset-password": "Reset Password",
    onboarding: "Account Setup"
  };
  return auth[parts[0]] || words(parts[0]);
}
