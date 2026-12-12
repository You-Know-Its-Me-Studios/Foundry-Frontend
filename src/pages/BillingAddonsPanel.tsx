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
  "addon-storage-250": "+250 GB R2 Storage Pack",
  // Legacy names retained strictly for read-only display of grandfathered active subscriptions.
  "addon-storage-50": "+50 GB R2 Storage Pack (Legacy)",
  "addon-storage-1000": "+1 TB R2 Storage Pack (Legacy)",
  "addon-alloy-express": "Alloy Express (Legacy)",
  "addon-amity-400": "Amity AI Add-On (Legacy)",
  "addon-amity-1000": "Amity AI Add-On (Legacy)",
  "addon-studio-seat": "Studio Seat (Legacy)"
};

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

  return (
    <section className="settings-band billing-addons-band" aria-labelledby="billing-addons-heading">
      <div className="settings-band-meta">
        <h2 id="billing-addons-heading">Storage Add-Ons</h2>
        <p className="settings-band-desc">
          Stackable +250 GB Cloudflare R2 storage packs ($10/mo or $100/yr). Collaborator seats are
          $0 across every plan.
        </p>
      </div>
      <div className="settings-band-body settings-card">
        <div className="settings-row">
          <div className="settings-row-main">
            <strong>Active Storage Packs</strong>
            <p className="small muted">
              {activeAddons.length === 0
                ? "No extra storage packs active. Free includes 5 GB, Pro includes 100 GB, and Studio includes 250 GB."
                : `${activeAddons.length} active storage ${activeAddons.length === 1 ? "pack" : "packs"} on your account.`}
            </p>
          </div>
          <Link className="button subtle small" to="/pricing#storage-addon">
            Add +250 GB Storage
          </Link>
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
                        toast("Add-on renewal turned off.");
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
