import { applicationRequestScope, applicationUrl, currentApplication } from "./application";
import type { ViewData } from "../domain/models";
import type { SellerPayouts, SellerPayoutDetails } from "../domain/payouts";
import { request, API_BASE, authClient, applicationProfile } from "./api";
import { uploadManager, type Transfer, type UploadResult } from "../uploads/manager";
import type {
  MarketAccount,
  MarketCart,
  MarketCartLine,
  MarketConfiguration,
  MarketDiscount,
  MarketLibrary,
  MarketOrder,
  MarketPage,
  MarketPlan,
  MarketProduct,
  MarketProductDetail,
  MarketProductInput,
  MarketQuote,
  MarketRelease,
  MarketSearch,
  MarketSupport,
  PublicMarketStore,
  MarketAllowance,
} from "../domain/marketplace";
export interface MarketReadOptions { page?: number; pageSize?: number; collection?: string; targetId?: string; q?: string }
export interface StoreBrowseOptions { q?: string; category?: MarketProduct["category"]; sort?: MarketSearch["sort"] }
export interface MarketPageInfo { page: number; pageSize: number; total: number }
function readQuery(options: MarketReadOptions = {}) { const params = new URLSearchParams(); for (const [key, value] of Object.entries(options)) if (value !== undefined) params.set(key, String(value)); return params.toString(); }
export interface StoreInput {
  handle: string;
  name: string;
  description: string;
  brandingUrl: string;
  brandingMediaId?: string;
  website: string;
  supportEmail: string;
  supportText: string;
  sellerDisclosure: string;
  revision: number;
}
export interface MarketBilling {
  pages?: Record<string, MarketPageInfo>;
  store: PublicMarketStore;
  allowance: MarketAllowance;
  orders: MarketOrder[];
  invoices: {
    id: string;
    status: string;
    total: number;
    amountPaid: number;
    currency: string;
    createdAt: string;
    url: string;
  }[];
  plans: MarketConfiguration["pricing"]["plans"];
  extraSlotPrice: number;
  paidAvailable: boolean;
  reason: string;
}
export interface QuoteInput {
  storefrontId: string;
  kind: MarketOrder["kind"];
  lines?: MarketCartLine[];
  code?: string;
  plan?: MarketPlan;
  slotQuantity?: number;
}
export interface CheckoutInput {
  quoteId: string;
  requestId: string;
  accepted: true;
  immediateDelivery: boolean;
  withdrawalAcknowledged: boolean;
  preorderConsent: string;
}
export interface MarketAdministration {
  configuration: MarketConfiguration;
  pages?: Record<string, MarketPageInfo>;
  stores: PublicMarketStore[];
  products: MarketProduct[];
  reports: MarketSupport[];
  reviews: import("../domain/marketplace").MarketReview[];
  orders: MarketOrder[];
  refunds: any[];
  jobs: any[];
  limits: any[];
  audit: any[];
  policies: any[];
  statistics: {
    currency: string;
    paidProductVolume: number;
    taxCollected: number;
    refunds: number;
    platformFees: number;
    processingCosts: number;
    sellerProceeds: number;
    netProfit: null;
    demoExcluded: boolean;
  };
}
export interface MarketplaceServices {
  sellerReadiness(): Promise<{ identityReady: boolean; agreementReady: boolean; paymentStatus: string; country: string; ready: boolean; available: boolean; storefrontId?: string }>;
  setupSeller(country?: string): Promise<{ url: string; status: string }>;
  demoCheckout(id: string, fail?: boolean): Promise<MarketOrder>;
  demoOnboard(id: string): Promise<unknown>;
  publishPolicy(input: {
    kind: "license" | "refund";
    templateId: string;
    version: string;
    title: string;
    text: string;
    reason: string;
  }): Promise<MarketAdministration>;
  configuration(options?: MarketReadOptions): Promise<MarketConfiguration>;
  account(options?: MarketReadOptions): Promise<MarketAccount>;
  search(filters: MarketSearch): Promise<MarketPage<MarketProduct>>;
  product(id: string, manage?: boolean, options?: MarketReadOptions): Promise<MarketProductDetail>;
  store(id: string, page?: number, filters?: StoreBrowseOptions): Promise<
    PublicMarketStore & {
      products: MarketPage<MarketProduct>;
      following: boolean;
      owner: { id: string; name: string; handle: string; avatar: string };
    }
  >;
  saveStore(input: StoreInput, id?: string): Promise<PublicMarketStore>;
  publishStore(id: string): Promise<void>;
  products(storeId: string, options?: MarketReadOptions): Promise<MarketPage<MarketProduct>>;
  saveProduct(
    storeId: string,
    input: MarketProductInput,
    id?: string,
  ): Promise<MarketProduct>;
  productAction(
    id: string,
    action: string,
    input?: Record<string, unknown>,
  ): Promise<unknown>;
  saveRelease(
    productId: string,
    input: Pick<
      MarketRelease,
      | "version"
      | "revision"
      | "majorVersion"
      | "changelog"
      | "availableAt"
      | "files"
      | "demoFiles"
      | "productState"
    >,
    id?: string,
  ): Promise<MarketRelease>;
  publishRelease(id: string, scheduled: boolean, expectedRevision: number): Promise<MarketProductDetail>;
  sign(
    name: string,
    agreement: MarketConfiguration["agreement"],
    consentText: string,
  ): Promise<{ id: string; signedAt: string }>;
  signatureUrl(id: string): string;
  agreementUrl(): string;
  staffList(storeId: string, options?: MarketReadOptions): Promise<MarketPage<NonNullable<PublicMarketStore["staff"]>[number]> & { related?: Partial<ViewData> }>;
  invite(storeId: string, profileId: string): Promise<void>;
  staff(
    storeId: string,
    profileId: string,
    action: "accept" | "revoke",
  ): Promise<void>;
  quote(input: QuoteInput): Promise<MarketQuote>;
  checkout(input: CheckoutInput): Promise<MarketOrder>;
  cart(): Promise<MarketCart>;
  addCart(line: MarketCartLine): Promise<MarketCart>;
  removeCart(productId: string): Promise<MarketCart>;
  order(id: string): Promise<MarketOrder>;
  reconcile(id: string): Promise<MarketOrder>;
  retry(id: string): Promise<MarketOrder | { url: string }>;
  cancelPreorder(id: string): Promise<MarketOrder>;
  library(options?: MarketReadOptions): Promise<MarketLibrary>;
  payouts(id?: string, page?: number): Promise<SellerPayouts>;
  payoutDetails(id: string | undefined, payoutId: string): Promise<SellerPayoutDetails>;
  reconcilePayouts(id?: string, repaymentId?: string): Promise<void>;
  repaySellerBalance(id: string | undefined, requestId: string): Promise<{ id: string; url: string }>;
  retryPayout(id: string | undefined, payoutId: string): Promise<SellerPayouts>;
  billing(id: string, options?: MarketReadOptions): Promise<MarketBilling>;
  planPreview(
    id: string,
    plan: MarketPlan,
  ): Promise<{
    target: MarketPlan;
    shortfall: number;
    unusedSlotsAvailable: number;
    slotsToBuy: number;
    cost: number;
    resetAt: string | null;
  }>;
  changePlan(id: string, plan: MarketPlan): Promise<MarketBilling>;
  onboard(
    id: string,
    country?: string,
  ): Promise<{ url: string; status: string }>;
  paymentStatus(id: string): Promise<unknown>;
  portal(id: string): Promise<{ url: string }>;
  countries(): Promise<string[]>;
  sellerOrders(
    id: string, options?: MarketReadOptions,
  ): Promise<{ orders: MarketOrder[]; ledger: any[]; financial: boolean; pages?: Record<string, MarketPageInfo> }>;
  discounts(storeId: string, options?: MarketReadOptions): Promise<MarketPage<MarketDiscount>>;
  saveDiscount(
    storeId: string,
    input: Omit<MarketDiscount, "id" | "storefrontId" | "uses">,
    id?: string,
  ): Promise<MarketDiscount>;
  upload(
    productId: string,
    releaseId: string,
    file: File,
    platform: string,
    purpose: "full" | "demo" | "browser",
    progress?: (percent: number) => void,
  ): Promise<{ id: string; state: string }>;
  removeFile(id: string): Promise<void>;
  access(
    id: string,
    kind: "download" | "play" | "demo",
    immediateDelivery: boolean,
    preview?: boolean,
  ): Promise<{
    url: string;
    expiresAt: string;
    kind: string;
    playable?: boolean;
  }>;
  wishlist(productId: string, active: boolean): Promise<{ active: boolean }>;
  follow(storeId: string, active: boolean): Promise<{ active: boolean }>;
  saved(options?: MarketReadOptions): Promise<{ products: MarketProduct[]; stores: PublicMarketStore[]; pages?: Record<string, MarketPageInfo> }>;
  preferences(input?: {
    creatorInApp: boolean;
    creatorEmail: boolean;
  }): Promise<{ creatorInApp: boolean; creatorEmail: boolean }>;
  review(id: string, rating: number, text: string): Promise<unknown>;
  supportList(options?: MarketReadOptions): Promise<MarketPage<MarketSupport>>;
  support(id: string): Promise<MarketSupport>;
  createSupport(input: {
    productId: string;
    orderId?: string;
    reviewId?: string;
    kind: MarketSupport["kind"];
    subject: string;
    text: string;
  }): Promise<MarketSupport>;
  escalate(id: string): Promise<MarketSupport>;
  resolve(id: string, reason: string): Promise<MarketSupport>;
  refund(
    orderId: string,
    input: {
      requestId: string;
      reason: string;
      ticketId?: string;
      allocations: { lineId: string; amount: number }[];
    },
  ): Promise<unknown>;
  administration(options?: MarketReadOptions): Promise<MarketAdministration>;
  moderate(
    target: string,
    id: string,
    action: string,
    reason: string,
  ): Promise<void>;
  limit(productId: string, bytes: number, reason: string): Promise<void>;
  runJobs(): Promise<MarketAdministration>;
}
export class HttpMarketplace implements MarketplaceServices {
  sellerReadiness = () => request<Awaited<ReturnType<MarketplaceServices["sellerReadiness"]>>>("/marketplace/seller-readiness");
  setupSeller = (country?: string) => request<{ url: string; status: string }>("/marketplace/seller-setup/onboard", "POST", { ...(country ? { country } : {}) });
  demoCheckout = (id: string, fail = false) =>
    request<MarketOrder>(`/marketplace/demo/checkout/${id}`, "POST", { fail });
  demoOnboard = (id: string) =>
    request(`/marketplace/demo/onboard/${id}`, "POST");
  publishPolicy = (input: {
    kind: "license" | "refund";
    templateId: string;
    version: string;
    title: string;
    text: string;
    reason: string;
  }) =>
    request<MarketAdministration>(
      "/marketplace/administration/policies",
      "POST",
      input,
    );
  configuration = (options: MarketReadOptions = {}) =>
    request<MarketConfiguration>(`/marketplace/configuration?${readQuery(options)}`);
  account = (options: MarketReadOptions = {}) => request<MarketAccount>(`/marketplace/account?${readQuery(options)}`);
  search = (f: MarketSearch) =>
    request<MarketPage<MarketProduct>>(
      "/marketplace/products/search",
      "POST",
      f,
      { safeRead: true },
    );
  product = (id: string, manage = false, options: MarketReadOptions = {}) =>
    request<MarketProductDetail>(
      `/marketplace/${manage ? "manage/" : ""}products/${id}?${readQuery(options)}`,
    );
  store = (id: string, page = 1, filters: StoreBrowseOptions = {}) =>
    request<
      PublicMarketStore & {
        products: MarketPage<MarketProduct>;
        following: boolean;
        owner: { id: string; name: string; handle: string; avatar: string };
      }
    >(`/marketplace/stores/${id}?${readQuery({ page, pageSize: 12, ...filters })}`);
  saveStore = (input: StoreInput, id?: string) =>
    request<PublicMarketStore>(
      `/marketplace/stores${id ? `/${id}` : ""}`,
      id ? "PATCH" : "POST",
      input,
    );
  publishStore = (id: string) =>
    request<void>(`/marketplace/stores/${id}/publish`, "POST");
  products = (id: string, options: MarketReadOptions = {}) =>
    request<MarketPage<MarketProduct>>(`/marketplace/stores/${id}/products?${readQuery(options)}`);
  saveProduct = (storeId: string, input: MarketProductInput, id?: string) =>
    request<MarketProduct>(
      id
        ? `/marketplace/manage/products/${id}`
        : `/marketplace/stores/${storeId}/products`,
      id ? "PATCH" : "POST",
      input,
    );
  productAction = (id: string, action: string, input = {}) =>
    request(`/marketplace/manage/products/${id}/actions`, "POST", {
      action,
      ...input,
    });
  saveRelease = (
    productId: string,
    input: Pick<
      MarketRelease,
      | "version"
      | "revision"
      | "majorVersion"
      | "changelog"
      | "availableAt"
      | "files"
      | "demoFiles"
      | "productState"
    >,
    id?: string,
  ) =>
    request<MarketRelease>(
      `/marketplace/manage/products/${productId}/releases${id ? `/${id}` : ""}`,
      id ? "PATCH" : "POST",
      input,
    );
  publishRelease = (id: string, scheduled: boolean, expectedRevision: number) =>
    request<MarketProductDetail>(
      `/marketplace/manage/releases/${id}/publish`,
      "POST",
      { scheduled, expectedRevision },
    );
  sign = (
    name: string,
    agreement: MarketConfiguration["agreement"],
    consentText: string,
  ) =>
    request<{ id: string; signedAt: string }>(
      "/marketplace/agreement/sign",
      "POST",
      {
        legalName: name,
        accepted: true,
        consentText,
        digest: agreement.digest,
        version: agreement.version,
      },
    );
  signatureUrl = (id: string) =>
    applicationUrl(`${API_BASE}/marketplace/agreements/${encodeURIComponent(id)}/download`);
  agreementUrl = () => applicationUrl(`${API_BASE}/marketplace/policies/seller/download`);
  staffList = (storeId: string, options: MarketReadOptions = {}) => request<MarketPage<NonNullable<PublicMarketStore["staff"]>[number]> & { related?: Partial<ViewData> }>(`/marketplace/stores/${storeId}/staff?${readQuery(options)}`);
  invite = (id: string, profileId: string) =>
    request<void>(`/marketplace/stores/${id}/staff`, "POST", { profileId });
  staff = (id: string, profileId: string, action: "accept" | "revoke") =>
    request<void>(`/marketplace/stores/${id}/staff/${profileId}`, "POST", {
      action,
    });
  quote = (input: QuoteInput) =>
    request<MarketQuote>("/marketplace/quote", "POST", {
      lines: [],
      code: "",
      ...input,
    });
  checkout = (input: CheckoutInput) =>
    request<MarketOrder>("/marketplace/checkout", "POST", input);
  cart = () => request<MarketCart>("/marketplace/cart");
  addCart = (line: MarketCartLine) =>
    request<MarketCart>("/marketplace/cart", "POST", line);
  removeCart = (id: string) =>
    request<MarketCart>(`/marketplace/cart/${id}`, "DELETE");
  order = (id: string) => request<MarketOrder>(`/marketplace/orders/${id}`);
  reconcile = (id: string) =>
    request<MarketOrder>(`/marketplace/orders/${id}/reconcile`, "POST");
  retry = (id: string) =>
    request<MarketOrder | { url: string }>(
      `/marketplace/orders/${id}/retry`,
      "POST",
    );
  cancelPreorder = (id: string) =>
    request<MarketOrder>(`/marketplace/orders/${id}/cancel`, "POST");
  library = (options: MarketReadOptions = {}) => request<MarketLibrary>(`/marketplace/library?${readQuery(options)}`);
  payouts = (id?: string, page = 1) => request<SellerPayouts>(`${id ? `/marketplace/stores/${id}` : "/commerce/seller"}/payouts?page=${page}`);
  payoutDetails = (id: string | undefined, payoutId: string) => request<SellerPayoutDetails>(`${id ? `/marketplace/stores/${id}` : "/commerce/seller"}/payouts/${payoutId}`);
  reconcilePayouts = (id?: string, repaymentId?: string) => request<void>(`${id ? `/marketplace/stores/${id}` : "/commerce/seller"}/payouts/reconcile`, "POST", { repaymentId });
  repaySellerBalance = (id: string | undefined, requestId: string) => request<{ id: string; url: string }>(`${id ? `/marketplace/stores/${id}` : "/commerce/seller"}/repayments`, "POST", { requestId, accepted: true });
  retryPayout = (id: string | undefined, payoutId: string) => request<SellerPayouts>(`${id ? `/marketplace/stores/${id}` : "/commerce/seller"}/payouts/${payoutId}/retry`, "POST");
  billing = (id: string, options: MarketReadOptions = {}) =>
    request<MarketBilling>(`/marketplace/stores/${id}/billing?${readQuery(options)}`);
  planPreview = (id: string, plan: MarketPlan) =>
    request<{
      target: MarketPlan;
      shortfall: number;
      unusedSlotsAvailable: number;
      slotsToBuy: number;
      cost: number;
      resetAt: string | null;
    }>(`/marketplace/stores/${id}/plan-preview`, "POST", { plan });
  changePlan = (id: string, plan: MarketPlan) =>
    request<MarketBilling>(`/marketplace/stores/${id}/plan`, "POST", { plan });
  onboard = (id: string, country?: string) =>
    request<{ url: string; status: string }>(
      `/marketplace/stores/${id}/onboard`,
      "POST",
      { country },
    );
  paymentStatus = (id: string) =>
    request(`/marketplace/stores/${id}/payment-status`, "POST");
  portal = (id: string) =>
    request<{ url: string }>(`/marketplace/stores/${id}/portal`, "POST");
  countries = () => request<string[]>("/marketplace/countries");
  sellerOrders = (id: string, options: MarketReadOptions = {}) =>
    request<{ orders: MarketOrder[]; ledger: any[]; financial: boolean; pages?: Record<string, MarketPageInfo> }>(
      `/marketplace/stores/${id}/orders?${readQuery(options)}`,
    );
  discounts = (id: string, options: MarketReadOptions = {}) =>
    request<MarketPage<MarketDiscount>>(`/marketplace/stores/${id}/discounts?${readQuery(options)}`);
  saveDiscount = (
    id: string,
    input: Omit<MarketDiscount, "id" | "storefrontId" | "uses">,
    discountId?: string,
  ) =>
    request<MarketDiscount>(
      `/marketplace/stores/${id}/discounts${discountId ? `/${discountId}` : ""}`,
      discountId ? "PATCH" : "POST",
      input,
    );
  async upload(
    productId: string,
    releaseId: string,
    file: File,
    platform: string,
    purpose: "full" | "demo" | "browser",
    progress?: (percent: number) => void,
  ) {
    const application = currentApplication(), expected = applicationProfile(application), account = await authClient.session(undefined, application);
    if (!expected || account.profileId !== expected) throw new Error("Sign in to the original account before uploading a file.");
    const profileId = account.profileId;
    return uploadManager.enqueue(file, application, profileId, { key: `market:${productId}:${releaseId}:${purpose}:${platform}`, label: "Product Release Files", href: `/workspace/marketplace/products/${encodeURIComponent(productId)}` }, async transfer => {
      const result = await this.uploadRaw(productId, releaseId, file, platform, purpose, progress, transfer, application);
      uploadManager.acknowledge(transfer.clientId); return result;
    }, (value, signal, retry) => request<UploadResult>(retry ? `/marketplace/uploads/${encodeURIComponent(value.id)}/inspection/retry` : `/files/market/${encodeURIComponent(value.id)}/status`, retry ? "POST" : "GET", undefined, { application, signal }));
  }
  private async uploadRaw(productId: string, releaseId: string, file: File, platform: string, purpose: "full" | "demo" | "browser", progress: ((percent: number) => void) | undefined, transfer: Transfer, application: import("./application").Application) {
    const scope = applicationRequestScope(application, transfer.signal), options = { application, signal: scope.signal };
    try {
    const sample = new Uint8Array(
      await new Blob([
        file.name,
        String(file.size),
        String(file.lastModified),
        file.slice(0, 65536),
        file.slice(Math.max(0, file.size - 65536)),
      ]).arrayBuffer(),
    );
    const fingerprint = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", sample)),
    )
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const upload = await request<{
      id: string;
      state?: string;
      partSize: number;
      partCount: number;
      parts: { number: number; etag: string; size: number }[];
    }>(
      `/marketplace/manage/products/${productId}/releases/${releaseId}/uploads`,
      "POST",
      {
        name: file.name,
        size: file.size,
        mime: file.type || "application/octet-stream",
        platform,
        purpose,
        fingerprint,
        clientId: transfer.clientId,
      }, options,
    );
    if (upload.state && upload.state !== "uploading") { transfer.progress(file.size, file.size); return request<UploadResult & { state: string }>(`/files/market/${encodeURIComponent(upload.id)}/status`, "GET", undefined, options); }
    const parts: { number: number; etag: string }[] = [];
    for (let part = 1; part <= upload.partCount; part++) {
      const start = (part - 1) * upload.partSize,
        chunk = file.slice(start, Math.min(file.size, start + upload.partSize));
      let etag: string | undefined;
      const stored = upload.parts?.find(
        (p) => p.number === part && p.size === chunk.size,
      );
      if (stored) {
        parts.push({ number: part, etag: stored.etag });
        transfer.progress(start + chunk.size, file.size);
        progress?.(Math.floor(((start + chunk.size) / file.size) * 100));
        continue;
      }
      for (let retry = 0; retry < 3 && !etag; retry++) {
        const signed = await request<{ url: string }>(
          `/marketplace/uploads/${upload.id}/part`,
          "POST",
          { part }, options,
        );
        try {
          etag = await new Promise<string>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            const abort = () => xhr.abort();
            const detach = () => scope.signal.removeEventListener("abort", abort);
            xhr.onabort = () => { detach(); reject(scope.signal.reason || new DOMException("Upload canceled.", "AbortError")); };
            scope.signal.addEventListener("abort", abort, { once: true });
            if (scope.signal.aborted) { detach(); reject(scope.signal.reason); return; }
            xhr.open("PUT", signed.url);
            xhr.withCredentials = false;
            xhr.upload.onprogress = (e) => {
              transfer.progress(start + e.loaded, file.size);
              progress?.(
                Math.min(
                  99,
                  Math.floor(((start + e.loaded) / file.size) * 100),
                ),
              ); };
            xhr.onerror = () => { detach(); reject(new Error("The upload was interrupted. Retry the file.")); };
            xhr.onload = () => {
              detach();
              const value = xhr.getResponseHeader("ETag");
              xhr.status >= 200 && xhr.status < 300 && value
                ? resolve(value)
                : reject(
                    new Error(
                      "The upload part could not be confirmed. Check storage access and retry.",
                    ),
                  );
            };
            xhr.send(chunk);
          });
        } catch (error) {
          if (scope.signal.aborted || retry === 2) throw error;
        }
      }
      parts.push({ number: part, etag: etag! });
    }
    transfer.processing();
    const result = await request<{ id: string; state: string }>(
      `/marketplace/uploads/${upload.id}/complete`,
      "POST",
      { parts }, options,
    );
    progress?.(100);
    return result;
    } finally { scope.dispose(); }
  }
  removeFile = (id: string) =>
    request<void>(`/marketplace/uploads/${id}`, "DELETE");
  access = (
    id: string,
    kind: "download" | "play" | "demo",
    immediateDelivery: boolean,
    preview = false,
  ) =>
    request<{ url: string; expiresAt: string; kind: string }>(
      `/marketplace/files/${id}/access`,
      "POST",
      {
        kind,
        immediateDelivery,
        withdrawalAcknowledged: immediateDelivery,
        preview,
      },
    );
  wishlist = (id: string, active: boolean) =>
    request<{ active: boolean }>(
      `/marketplace/products/${id}/wishlist`,
      "POST",
      { active },
    );
  follow = (id: string, active: boolean) =>
    request<{ active: boolean }>(`/marketplace/stores/${id}/follow`, "POST", {
      active,
    });
  saved = (options: MarketReadOptions = {}) =>
    request<{ products: MarketProduct[]; stores: PublicMarketStore[]; pages?: Record<string, MarketPageInfo> }>(
      `/marketplace/saved?${readQuery(options)}`,
    );
  preferences = (input?: { creatorInApp: boolean; creatorEmail: boolean }) =>
    request<{ creatorInApp: boolean; creatorEmail: boolean }>(
      "/marketplace/preferences",
      input ? "PATCH" : "GET",
      input,
    );
  review = (id: string, rating: number, text: string) =>
    request(`/marketplace/products/${id}/review`, "POST", { rating, text });
  supportList = (options: MarketReadOptions = {}) => request<MarketPage<MarketSupport>>(`/marketplace/support?${readQuery(options)}`);
  support = (id: string) =>
    request<MarketSupport>(`/marketplace/support/${id}`);
  createSupport = (input: {
    productId: string;
    orderId?: string;
    reviewId?: string;
    kind: MarketSupport["kind"];
    subject: string;
    text: string;
  }) => request<MarketSupport>("/marketplace/support", "POST", input);
  escalate = (id: string) =>
    request<MarketSupport>(`/marketplace/support/${id}/escalate`, "POST");
  resolve = (id: string, reason: string) =>
    request<MarketSupport>(`/marketplace/support/${id}/resolve`, "POST", {
      reason,
    });
  refund = (
    id: string,
    input: {
      requestId: string;
      reason: string;
      ticketId?: string;
      allocations: { lineId: string; amount: number }[];
    },
  ) => request(`/marketplace/orders/${id}/refunds`, "POST", input);
  administration = (options: MarketReadOptions = {}) =>
    request<MarketAdministration>(`/marketplace/administration?${readQuery(options)}`);
  moderate = (target: string, id: string, action: string, reason: string) =>
    request<void>("/marketplace/administration/moderate", "POST", {
      target,
      id,
      action,
      reason,
    });
  limit = (productId: string, bytes: number, reason: string) =>
    request<void>("/marketplace/administration/limits", "POST", {
      productId,
      bytes,
      reason,
    });
  runJobs = () =>
    request<MarketAdministration>(
      "/marketplace/administration/reconcile",
      "POST",
    );
}
// Live and demo use the same HTTP contract; API_BASE selects the server-isolated
// namespace. There is no mock fallback after a network or authorization error.
export const marketplaceServices: MarketplaceServices = new HttpMarketplace();
