import { useExpansion } from "../app/expansion";
import { useApp, usePerson, useTask } from "../app/state";
import { request } from "../services/api";
import { Link } from "../components/ApplicationNavigation";
import { Badge, DateLabel, ErrorBox } from "../components/ui";

type AddonsPayload = {
  activeAddons: {
    id: string;
    addonId: string;
    plan: "monthly" | "annual";
    status: string;
    paidThrough: string;
    cancelAtPeriodEnd: boolean;
    quantity: number;
  }[];
  extraStorageBytes?: number;
};

const ADDON_NAMES: Record<string, string> = {
  "suite-creator": "Creator Suite",
  "suite-alloy": "Alloy Suite",
  "suite-live": "Live Suite",
  "addon-storage-250": "+250 GB R2 Storage Pack"
};

const isSuiteId = (addonId: string) =>
  addonId === "suite-creator" || addonId === "suite-alloy" || addonId === "suite-live";

export function BillingAddonsPanel() {
  const person = usePerson();
  const { toast } = useApp();
  const task = useTask();
  const state = useExpansion(
    `billing-addons:${person?.id || "guest"}`,
    () => request<AddonsPayload>("/commerce/addons"),
    { enabled: Boolean(person) }
  );
  const data = state.data;
  if (!data || !Array.isArray(data.activeAddons)) return null;

  const activeAddons = data.activeAddons;
  const activeSuites = activeAddons.filter(addon => isSuiteId(addon.addonId));
  const activeStorage = activeAddons.filter(addon => !isSuiteId(addon.addonId));

  return (
    <section className="settings-band billing-addons-band" aria-labelledby="billing-addons-heading">
      <div className="settings-band-meta">
        <h2 id="billing-addons-heading">Active Suites &amp; Storage Add-Ons</h2>
        <p className="settings-band-desc">
          Modular Foundry suites ($15/mo or $150/yr each) and stackable +250 GB Cloudflare R2 storage packs ($10/mo or $100/yr). Collaborator seats are $0 across every plan.
        </p>
      </div>
      <div className="settings-band-body settings-card">
        <div className="settings-row">
          <div className="settings-row-main">
            <strong>Active Suites &amp; Packs</strong>
            <p className="small muted">
              {activeAddons.length === 0
                ? "No active suites or storage packs. Free includes 5 GB, Creator or Alloy Suite adds +100 GB, and Foundry Complete includes 250 GB."
                : `${activeSuites.length} active ${activeSuites.length === 1 ? "suite" : "suites"} and ${activeStorage.length} storage ${activeStorage.length === 1 ? "pack" : "packs"} on your account.`}
            </p>
          </div>
          <div className="actions">
            <Link className="button subtle small" to="/pricing#modular-suites-heading">
              Browse Suites
            </Link>
            <Link className="button subtle small" to="/pricing#storage-addon">
              Add +250 GB Storage
            </Link>
          </div>
        </div>

        <ErrorBox error={task.error} />

        {activeAddons.length > 0 && (
          <div className="settings-rows">
            {activeAddons.map(addon => (
              <div key={addon.id} className="settings-row">
                <div className="settings-row-main">
                  <div className="billing-addon-title">
                    <strong>{ADDON_NAMES[addon.addonId] || addon.addonId}</strong>
                    <Badge tone={addon.cancelAtPeriodEnd ? "warning" : "active"}>
                      {addon.cancelAtPeriodEnd ? "Ending at period close" : addon.status}
                    </Badge>
                  </div>
                  <p className="small muted">
                    {addon.plan === "annual" ? "Annual" : "Monthly"} · Paid through{" "}
                    <DateLabel value={addon.paidThrough} />
                  </p>
                </div>
                {!addon.cancelAtPeriodEnd && addon.status === "active" && (
                  <button
                    type="button"
                    className="button subtle small"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        await request(`/commerce/addons/${encodeURIComponent(addon.id)}/cancel`, "POST");
                        toast(isSuiteId(addon.addonId) ? "Suite renewal turned off." : "Add-on renewal turned off.");
                        await state.refresh();
                      })
                    }
                  >
                    Turn Off Renewal
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
