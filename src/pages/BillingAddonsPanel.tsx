import { useState } from "react";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson, useTask } from "../app/state";
import { request } from "../services/api";
import { Link } from "../components/ApplicationNavigation";
import { Badge, DateLabel, ErrorBox, Field } from "../components/ui";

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
  activePasses: {
    id: string;
    kind: string;
    status: string;
    creditsRemaining?: number;
    expiresAt?: string;
  }[];
  assignedStudioSeat: { id: string; ownerId: string; status: string } | null;
  extraStorageBytes: number;
  extraMonthlyAmityCredits: number;
  jamHostCredits: number;
  spotlightCredits: number;
  studioSeats: {
    totalSlots: number;
    seats: {
      id: string;
      memberId: string;
      status: string;
      monthlyAmityCapCredits?: number | null;
      member: { id: string; name: string; handle: string } | null;
    }[];
  };
};

const ADDON_NAMES: Record<string, string> = {
  "addon-alloy-express": "Alloy Express Pass",
  "addon-storage-50": "+50 GB R2 Storage Pack",
  "addon-storage-250": "+250 GB R2 Storage Pack",
  "addon-storage-1000": "+1 TB R2 Storage Pack",
  "addon-amity-400": "+400 Monthly Amity AI Credits",
  "addon-amity-1000": "+1,000 Monthly Amity AI Credits",
  "addon-studio-seat": "Extra Studio Team Seat",
  "pass-launch-sprint": "14-Day Launch Sprint Pass",
  "pass-hiring-sprint": "30-Day Hiring Sprint Pass",
  "pass-game-jam": "Glint Game Jam Host Pass",
  "pass-verified-trust": "Verified Identity Badge",
  "pass-spotlight-7d": "7-Day Labeled Spotlight Boost"
};

export function BillingAddonsPanel() {
  const person = usePerson();
  const { toast } = useApp();
  const task = useTask();
  const [seatMemberId, setSeatMemberId] = useState("");
  const [seatCapDrafts, setSeatCapDrafts] = useState<Record<string, string>>({});
  const state = useExpansion(
    `billing-addons:${person?.id || "guest"}`,
    () => request<AddonsPayload>("/commerce/addons"),
    { enabled: Boolean(person) }
  );
  const data = state.data;
  if (!data || !Array.isArray(data.activeAddons)) return null;

  const activeAddons = data.activeAddons;
  const activePasses = Array.isArray(data.activePasses) ? data.activePasses : [];
  const studioSeats = data.studioSeats ?? { totalSlots: 0, seats: [] };

  const hasAnything =
    activeAddons.length > 0 ||
    activePasses.length > 0 ||
    Boolean(data.assignedStudioSeat) ||
    studioSeats.totalSlots > 0;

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
            Add-Ons, Burst Passes &amp; Studio Seats
          </h2>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            Stackable storage packs, recurring Amity AI boosts, active Sprint passes, and Studio
            team seats.
          </p>
        </div>
        <Link className="button subtle small" to="/pricing?tab=passes">
          Browse Passes &amp; Add-Ons
        </Link>
      </div>

      <ErrorBox error={task.error} />

      {!hasAnything && (
        <p className="muted">
          No active standalone add-ons or burst passes yet. Add stackable R2 storage, Bid packs,
          Launch/Hiring Sprint passes, or Studio Seats anytime on the Pricing page.
        </p>
      )}

      {data.assignedStudioSeat && (
        <p className="info-box">
          You hold an active <strong>Studio Team Seat</strong> sponsored by your studio owner,
          unlocking full Solo perks, Glint Pass, Alloy Express, and +300 monthly Amity AI credits.
        </p>
      )}

      {activeAddons.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>Recurring Add-Ons</h3>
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

      {activePasses.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>Active Passes &amp; Credits</h3>
          <div style={{ display: "grid", gap: 10 }}>
            {activePasses.map(pass => (
              <div
                key={pass.id}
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
                  <strong>{ADDON_NAMES[pass.kind] || pass.kind}</strong>{" "}
                  <Badge>{pass.status}</Badge>
                  <div className="muted" style={{ fontSize: 13 }}>
                    {pass.expiresAt ? (
                      <>
                        Active through <DateLabel value={pass.expiresAt} />
                      </>
                    ) : pass.creditsRemaining !== undefined ? (
                      `${pass.creditsRemaining} credit${pass.creditsRemaining === 1 ? "" : "s"} remaining`
                    ) : (
                      "Permanent entitlement"
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {studioSeats.totalSlots > 0 && (
        <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
          <h3 style={{ fontSize: 15, marginBottom: 6 }}>
            Studio Team Seats ({studioSeats.seats.length} / {studioSeats.totalSlots} assigned)
          </h3>
          {studioSeats.seats.map(seat => {
            const draftVal =
              seatCapDrafts[seat.id] ??
              (seat.monthlyAmityCapCredits ? String(seat.monthlyAmityCapCredits) : "");
            return (
              <div
                key={seat.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                  padding: "8px 0",
                  borderBottom: "1px solid var(--line)"
                }}
              >
                <div>
                  <strong>
                    {seat.member ? `${seat.member.name} (@${seat.member.handle})` : seat.memberId}
                  </strong>
                  <div className="muted" style={{ fontSize: 12.5 }}>
                    Amity monthly cap:{" "}
                    {seat.monthlyAmityCapCredits ? `${seat.monthlyAmityCapCredits} credits/mo` : "No cap"}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    placeholder="No cap"
                    aria-label="Monthly Amity credit cap"
                    style={{ width: 115 }}
                    value={draftVal}
                    onChange={e =>
                      setSeatCapDrafts(prev => ({ ...prev, [seat.id]: e.target.value }))
                    }
                  />
                  <button
                    type="button"
                    className="button subtle small"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        const trimmed = draftVal.trim();
                        const cap = trimmed ? Number(trimmed) : null;
                        await request(`/commerce/studio-seats/${encodeURIComponent(seat.id)}`, "PATCH", {
                          monthlyAmityCapCredits: cap
                        });
                        toast(cap ? `Amity seat cap set to ${cap} credits/mo.` : "Amity seat cap removed.");
                        await state.refresh();
                      })
                    }
                  >
                    Save Cap
                  </button>
                  <button
                    type="button"
                    className="button subtle small"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        await request(`/commerce/studio-seats/${encodeURIComponent(seat.id)}`, "DELETE");
                        toast("Studio seat unassigned.");
                        await state.refresh();
                      })
                    }
                  >
                    Remove Seat
                  </button>
                </div>
              </div>
            );
          })}
          {studioSeats.seats.length < studioSeats.totalSlots && (
            <form
              style={{ display: "flex", gap: 8, alignItems: "flex-end", marginTop: 10, flexWrap: "wrap" }}
              onSubmit={e => {
                e.preventDefault();
                const handle = seatMemberId.trim().replace(/^@+/, "");
                if (!handle) return;
                void task.run(async () => {
                  await request("/commerce/studio-seats", "POST", { handle });
                  setSeatMemberId("");
                  toast(`Studio seat assigned to @${handle}.`);
                  await state.refresh();
                });
              }}
            >
              <Field label="Teammate @handle">
                <input
                  value={seatMemberId}
                  onChange={e => setSeatMemberId(e.target.value)}
                  placeholder="@teammate"
                />
              </Field>
              <button className="button small" disabled={task.pending || !seatMemberId.trim()}>
                Assign Seat
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
