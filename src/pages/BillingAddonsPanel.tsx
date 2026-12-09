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
    <section className="panel" aria-labelledby="billing-addons-heading" style={{ marginTop: 24 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 12
        }}
      >
        <div>
          <h2 id="billing-addons-heading" style={{ margin: 0 }}>
            Storage Add-Ons
          </h2>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            Stackable +250 GB Cloudflare R2 storage packs ($10/mo or $100/yr). Collaborator seats
            are $0 across every plan.
          </p>
        </div>
        <Link className="button subtle small" to="/pricing#storage-addon">
          Add +250 GB Storage
        </Link>
      </div>

      <ErrorBox error={task.error} />

      {activeAddons.length === 0 ? (
        <p className="muted">
          No extra storage packs active. Free includes 5 GB, Pro includes 100 GB, and Studio
          includes 250 GB. Stack +250 GB packs anytime on Pricing.
        </p>
      ) : (
        <div style={{ marginTop: 12 }}>
          <div style={{ display: "grid", gap: 10 }}>
            {activeAddons.map(addon => (
              <div
                key={addon.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                  padding: "12px 14px",
                  border: "1px solid var(--line)",
                  borderRadius: 10
                }}
              >
                <div>
                  <strong>{ADDON_NAMES[addon.addonId] || addon.addonId}</strong>{" "}
                  <Badge>{addon.cancelAtPeriodEnd ? "Ending at period close" : addon.status}</Badge>
                  <div className="muted" style={{ fontSize: 13 }}>
                    {addon.plan === "annual" ? "Annual" : "Monthly"} · Paid through{" "}
                    <DateLabel value={addon.paidThrough} />
                  </div>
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
        </div>
      )}
    </section>
  );
}
