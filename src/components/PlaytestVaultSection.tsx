import { useEffect, useState } from "react";
import { useApp, useTask } from "../app/state";
import {
  SandboxPreviewBanner,
  SandboxUnlockButton,
  useMembership,
  useUpgradeDraft
} from "./MembershipTools";
import { CopyTextButton } from "./PresenceHubBar";
import { ErrorBox, Field } from "./ui";
import { request } from "../services/api";
import "../styles/toolkit-primitives.css";

type PlaytestVault = {
  id: string;
  title: string;
  versionLabel: string;
  keys: { code: string; uses: number; maxUses: number }[];
  redeemedProfileIds: string[];
};

export function PlaytestVaultSection({
  defaultBuildKind = "desktop",
  fixedProjectId,
  fixedGameId,
  compact = false
}: {
  defaultBuildKind?: "glint" | "desktop";
  fixedProjectId?: string;
  fixedGameId?: string;
  compact?: boolean;
}) {
  const { toast } = useApp();
  const task = useTask();
  const membership = useMembership();
  const features = membership.data?.features || {};
  const playtestsLocked = Boolean(membership.data) && !features["private-playtests"];

  const [vaults, setVaults] = useState<PlaytestVault[]>([]);
  const [games, setGames] = useState<{ id: string; title: string; state: string }[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [vaultForm, setVaultForm] = useState({
    title: "",
    versionLabel: "0.1.0-alpha",
    buildKind: defaultBuildKind,
    gameId: fixedGameId || "",
    kanbanProjectId: fixedProjectId || ""
  });
  const [redeemCode, setRedeemCode] = useState("");

  useUpgradeDraft(
    `playtest-vault:${fixedProjectId || fixedGameId || defaultBuildKind}`,
    vaultForm,
    setVaultForm,
    Boolean(membership.data)
  );

  useEffect(() => {
    request<{ owned: PlaytestVault[] }>("/glint/playtests")
      .then(r => setVaults(r.owned || []))
      .catch(() => undefined);
    if (!fixedGameId || !fixedProjectId) {
      request<{
        games?: { id: string; title: string; state: string }[];
        projects?: { id: string; name: string }[];
      }>("/member-tools/toolkit-context")
        .then(ctx => {
          setGames(ctx.games || []);
          setProjects(ctx.projects || []);
        })
        .catch(() => undefined);
    }
  }, [fixedGameId, fixedProjectId]);

  return (
    <section className="panel toolkit-card">
      <div className="toolkit-card-head">
        <div>
          <h2>Private Playtest Vault &rarr; Alloy Kanban</h2>
          <p className="toolkit-card-sub">
            {defaultBuildKind === "glint"
              ? "Distribute gated invite keys for browser or standalone alpha builds and pipe tester bug reports straight onto your Alloy Kanban board."
              : "Issue private alpha tester invite keys for your standalone or browser build and route tester feedback directly to your project Kanban board."}
          </p>
        </div>
      </div>
      {playtestsLocked && <SandboxPreviewBanner feature="private-playtests" />}

      <div className="toolkit-grid-2">
        <Field label="Playtest Title">
          <input
            value={vaultForm.title}
            onChange={e => setVaultForm(v => ({ ...v, title: e.target.value }))}
            placeholder="Combat Alpha Build"
          />
        </Field>
        <Field label="Version">
          <input
            value={vaultForm.versionLabel}
            onChange={e => setVaultForm(v => ({ ...v, versionLabel: e.target.value }))}
          />
        </Field>
        <Field label="Build Type">
          <select
            value={vaultForm.buildKind}
            onChange={e =>
              setVaultForm(v => ({ ...v, buildKind: e.target.value as "glint" | "desktop" }))
            }
          >
            <option value="desktop">Standalone / Desktop Build</option>
            <option value="glint">Glint Browser Build</option>
          </select>
        </Field>
        {!fixedProjectId && (
          <Field label="Linked Foundry Project (auto Kanban cards)">
            <select
              value={vaultForm.kanbanProjectId}
              onChange={e => setVaultForm(v => ({ ...v, kanbanProjectId: e.target.value }))}
            >
              <option value="">No linked Kanban board</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        {vaultForm.buildKind === "glint" && !fixedGameId && (
          <Field label="Glint Browser Game (optional)">
            <select
              value={vaultForm.gameId}
              onChange={e => setVaultForm(v => ({ ...v, gameId: e.target.value }))}
            >
              <option value="">Select a Glint game...</option>
              {games.map(g => (
                <option key={g.id} value={g.id}>
                  {g.title} ({g.state})
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>

      <ErrorBox error={task.error} />

      <div className="toolkit-actions">
        {playtestsLocked ? (
          <SandboxUnlockButton feature="private-playtests" verb="Publish" />
        ) : (
          <button
            type="button"
            className="button small"
            disabled={task.pending || membership.loading || vaultForm.title.trim().length < 3}
            onClick={() =>
              void task.run(async () => {
                const targetProjectId = fixedProjectId || vaultForm.kanbanProjectId;
                const targetGameId = fixedGameId || vaultForm.gameId;
                const created = await request<PlaytestVault>("/glint/playtests", "POST", {
                  title: vaultForm.title.trim(),
                  versionLabel: vaultForm.versionLabel.trim(),
                  buildKind: vaultForm.buildKind,
                  ...(targetGameId ? { gameId: targetGameId } : {}),
                  ...(targetProjectId ? { kanbanProjectId: targetProjectId } : {}),
                  initialKeyCount: 5,
                  keyMaxUses: 1
                });
                setVaults(prev => [created, ...prev]);
                setVaultForm(v => ({ ...v, title: "" }));
                toast?.("Playtest vault created with 5 invite keys!");
              })
            }
          >
            Create Private Playtest Vault
          </button>
        )}
      </div>

      {!compact && (
        <div className="toolkit-divider">
          <strong style={{ fontSize: 13.5 }}>Redeem a Playtest Invite Code</strong>
          <div className="toolkit-actions">
            <input
              placeholder="PLAY-XXXX-XXXX"
              value={redeemCode}
              onChange={e => setRedeemCode(e.target.value)}
              style={{ maxWidth: 260 }}
            />
            <button
              type="button"
              className="button subtle small"
              disabled={task.pending || redeemCode.trim().length < 6}
              onClick={() =>
                void task.run(async () => {
                  const res = await request<{ title: string }>("/glint/playtests/redeem", "POST", {
                    code: redeemCode.trim()
                  });
                  setRedeemCode("");
                  toast?.(`Unlocked playtest: ${res.title}`);
                })
              }
            >
              Redeem Code
            </button>
          </div>
        </div>
      )}

      {vaults.length > 0 && (
        <div className="toolkit-list">
          {vaults.map(v => (
            <div key={v.id} className="toolkit-row">
              <div className="toolkit-row-main">
                <strong>{v.title}</strong> ({v.versionLabel}) · {v.redeemedProfileIds.length}{" "}
                tester(s)
                <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                  Invite keys: {v.keys.slice(0, 5).map(k => k.code).join(" · ")}
                </div>
              </div>
              {v.keys[0] && (
                <CopyTextButton value={v.keys.map(k => k.code).join("\n")} label="Copy Keys" />
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
