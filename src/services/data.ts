import { currentApplication, type Application } from "./application";
import type { Notification, ViewData } from "../domain/models";
import { request, isLocalMockMode } from "./api";

export interface DataPage {
  page: number;
  pageSize: number;
  total: number;
}
export type ScopedView = ViewData & {
  pages: Record<string, DataPage>;
  counts?: Record<string, number>;
};
export type DataScope =
  | "home"
  | "project"
  | "person"
  | "workspace-projects"
  | "recruitment"
  | "library"
  | "notifications"
  | "profile-edit"
  | "moderation"
  | "options";
export type DataQuery = Record<string, string | number | undefined>;
export function readData(scope: DataScope, query: DataQuery = {}, signal?: AbortSignal) {
  if (isLocalMockMode)
    return import("./local-data").then(module => module.localData(scope, query, signal));
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value !== undefined && value !== "") params.set(key, String(value));
  return request<ScopedView>(`/data/${scope}?${params}`, "GET", undefined, { signal });
}
export interface NotificationSummary {
  profileId: string | null;
  unread: number;
  total: number;
  cutoff: string;
}
export interface NotificationPage extends NotificationSummary, DataPage {
  items: Notification[];
}
export const notificationServices = {
  summary: (signal?: AbortSignal) =>
    isLocalMockMode
      ? import("./local-data").then(module => module.localNotifications())
      : request<NotificationSummary>("/notifications/summary", "GET", undefined, { signal }),
  list: (
    query: { page?: number; pageSize?: number; unread?: boolean } = {},
    signal?: AbortSignal
  ) => {
    if (isLocalMockMode)
      return import("./local-data").then(module =>
        module.localNotifications(query.page, query.pageSize, query.unread)
      );
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query))
      if (value !== undefined) params.set(key, String(value));
    return request<NotificationPage>(`/notifications?${params}`, "GET", undefined, { signal });
  },
  readAll: (cutoff: string) =>
    isLocalMockMode
      ? import("./local-data").then(module => module.localReadAll(cutoff))
      : request<void>("/notifications/read-all", "POST", { cutoff })
};

export interface DataMutation {
  application?: Application;
  path: string;
  method?: string;
  waitUntil?: (read: Promise<unknown>) => void;
}
export function subscribeMutations(listener: (mutation: DataMutation) => void) {
  const application = currentApplication();
  const handle = (event: Event) => {
    const detail = (event as CustomEvent<DataMutation>).detail;
    if (detail && (detail.application || currentApplication()) === application) listener(detail);
  };
  window.addEventListener("foundry-data-mutated", handle);
  return () => window.removeEventListener("foundry-data-mutated", handle);
}

/** Keep automatic refreshes within the feature whose persisted records changed. */
export function resourceAffected(key: string, path: string) {
  // Membership purchases, accepted offers, project membership and a first Flux conversation each change the grant.
  if (key === "alloy-membership-access")
    return /^\/(?:commerce|offers|projects|project-ownership-transfers|alloy\/flux)(?:\/|$)/.test(
      path
    );
  if (/^project-(?:ownership-transfers|membership-history):/.test(key))
    return /^\/(?:projects|project-ownership-transfers)(?:\/|$)/.test(path);
  if (/^(?:my-files:|file-folder-picker:|existing-files:)/.test(key))
    return /^\/(?:files|media)(?:\/|$)/.test(path);
  if (/^alloy-(?:directory|people|person):/.test(key))
    return /^\/(?:profiles|alloy\/(?:conversations|communities|account|people)|auth)(?:\/|$)/.test(
      path
    );
  if (/^media-url:/.test(key)) return /^\/(?:media|files)(?:\/|$)/.test(path);
  if (/^alloy-account:/.test(key)) return /^\/(?:auth|alloy\/account|profiles)(?:\/|$)/.test(path);
  if (/^alloy-shared-notifications:/.test(key)) return /^\/workspace\/preferences/.test(path);
  if (
    /^(?:community:|briefing:|briefing-catchup:|board:|board-task:|board-options:|room-section:|room-search:|artifact:|artifact-history:|work-request:|flux-requests:|flux-billing|alloy-search:|alloy-activity:|alloy-invite:)/.test(
      key
    )
  ) {
    // Visit tracking and read receipts do not change reusable page content.
    if (/\/briefing\/visits$|\/read$/.test(path)) return false;
    const hub = path.match(/^\/alloy\/communities\/([^/?]+)/)?.[1];
    if (
      hub &&
      /^(?:community:|briefing:|briefing-catchup:|board:|board-task:|board-options:)/.test(key)
    )
      return key.split(":")[1] === decodeURIComponent(hub);
    return /^\/alloy\//.test(path);
  }
  if (/^news/.test(key)) return /^\/news/.test(path);
  if (isLocalMockMode && path === "*") return !/^(editor:|market-editor:|course-editor:)/.test(key);
  if (/^(editor:|market-editor:|course-editor:)/.test(key)) return false;
  if (/^next-steps:/.test(key))
    return /^\/(?:profiles|projects|applications|courses|community|marketplace|alloy)(?:\/|$)/.test(
      path
    );
  if (/^onboarding:/.test(key)) return /^\/(?:workspace\/onboarding|auth)(?:\/|$)/.test(path);
  if (key === "workspace-navigation")
    return /^\/(?:projects|project-ownership-transfers|roles|applications|invitations|offers|community|marketplace|commerce|creator-bundles|courses)/.test(
      path
    );
  if (/^data:/.test(key)) {
    if (/^data:options:/.test(key))
      return /^\/(?:profiles|projects|roles|community|applications|offers)(?:\/|$)/.test(path);
    if (/^data:(?:home|project|workspace-projects|person):/.test(key))
      return /^\/(?:projects|project-ownership-transfers|roles|applications|invitations|offers|interest|profiles|saved|recruitment|availability|community)/.test(
        path
      );
    if (/^data:recruitment:/.test(key))
      return /^\/(?:applications|invitations|offers|interest|projects|roles)/.test(path);
    if (/^data:library:/.test(key))
      return /^\/(?:saved|saved-searches|projects|roles|offers|profiles|marketplace|notifications)/.test(
        path
      );
    if (/^data:profile-edit:/.test(key)) return /^\/(?:profiles|media|availability)/.test(path);
    if (/^data:moderation:/.test(key)) return /^\/(?:reports|community-moderation)/.test(path);
    return false;
  }
  if (/^uploads:/.test(key)) return /^\/media(?:\/|$)/.test(path);
  if (/^(?:account-|policy-notices)/.test(key)) return /^\/(?:auth|agreements|policies)/.test(path);
  if (/^notification-preferences:/.test(key))
    return /^\/workspace\/preferences(?:\?|$)|^\/auth\/settings(?:\?|$)/.test(path);
  if (/^(?:notification-|notifications)/.test(key)) return /^\/notifications/.test(path);
  if (
    /^(?:market-config|market-library-config|market-support-config|market-countries|market-policy-choices)/.test(
      key
    )
  )
    return /^\/marketplace\/administration\/(?:policies|configuration)/.test(path);
  if (/^(?:market-saved|following:)/.test(key))
    return /^\/marketplace\/(?:products\/[^/]+\/wishlist|stores\/[^/]+\/follow)/.test(path);
  if (/^market-store-staff:/.test(key)) return /^\/marketplace\/stores\/[^/]+\/staff/.test(path);
  if (/^(?:market-own-products|market-bundle-products|discount-products)/.test(key))
    return /^\/marketplace\/(?:stores\/[^/]+\/products|manage\/(?:products|releases))/.test(path);
  if (/^(?:market-support:|support-case:|support-order:)/.test(key))
    return /^\/marketplace\/(?:support|orders|refunds|administration)/.test(path);
  if (/^(?:market-|support-|store-payouts)/.test(key))
    return /^\/(?:marketplace|auth\/identity)/.test(path);
  if (/^(?:course|courses)/.test(key)) return /^\/courses/.test(path);
  if (/^(?:billing|.*-account|intro-cost|purchase-pricing|pricing)/.test(key))
    return /^\/(?:commerce|marketplace|agreements|auth\/identity|administration)/.test(path);
  if (/^(?:administration|community-moderation)/.test(key))
    return /^\/(?:administration|community|commerce|reports)/.test(path);
  if (/^(?:catalog|role-plan|fit|application-feedback|comparison-plan)/.test(key))
    return /^\/(?:projects|roles|offers|profiles|recruitment|application-feedback|saved|community)/.test(
      path
    );
  if (
    /^(?:learning|record|workhub|linked|editor-related|editor-resources|feedback-resource|profile-portfolio|portfolio|publishing|creator-bundles|bundle-resources|saved-resource|saved-search-alerts)/.test(
      key
    )
  )
    return /^\/(?:community|creator-bundles|workspace\/saved-resources|saved-searches|commerce|profiles)/.test(
      path
    );
  return false;
}
