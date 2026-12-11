import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowClockwise,
  CaretDown,
  CaretUp,
  Check,
  Code,
  Copy,
  DownloadSimple,
  Fingerprint,
  Gear,
  Globe,
  LockSimple,
  Package,
  SealCheck,
  ShieldCheck,
  Terminal,
  Warning
} from "@/components/icons";
import { PackageXRayBadge, ProoflineBadge } from "./BrandMarks";
import { useExpansion } from "../app/expansion";
import type { ResourceOptions } from "../app/resources";
import { ServiceError } from "../domain/models";
import {
  trustApi,
  type PackageXRay as XRay,
  type PublicFileXRay,
  type PublicReleaseXRayDiff,
  type PublicXRayVerification,
  type XRayTrustTier
} from "../services/trust";
import { Link } from "./ApplicationNavigation";
import { marketFileSize } from "./MarketplaceUI";
import { ErrorBox } from "./ui";
import styles from "./PackageXRay.module.css";

export const useProductXRay = (productId: string, options?: ResourceOptions) =>
  useExpansion(`product-xray:${productId}`, () => trustApi.getProductXRay(productId), options);

const READABILITY: Record<XRay["sourceReadability"], string> = {
  all_readable: "100% readable source",
  mixed: "Mixed source & binaries",
  binaries_only: "Compiled binaries only",
  non_code: "Media & non-code assets"
};
const TOUCHPOINTS: [keyof XRay["touchpoints"], string][] = [
  ["shellExec", "Shell execution"],
  ["filesystemWrite", "Filesystem writes"],
  ["registryOrSystemConfig", "System / Registry config"],
  ["credentialOrEnvPaths", "Env / Credential paths"]
];
const TOUCHPOINT_MAP = Object.fromEntries(TOUCHPOINTS) as Record<string, string>;
const TRUST_TIER_META: Record<XRayTrustTier, { label: string; tone: "good" | "warn" | "danger" | "neutral" }> = {
  transparent_source: { label: "X-Ray Verified: Transparent Source", tone: "good" },
  signed_binary: { label: "X-Ray Inspected: Signed Binary", tone: "good" },
  unsigned_binary: { label: "X-Ray Inspected: Unsigned Binary", tone: "warn" },
  non_code: { label: "X-Ray Inspected: Media & Assets", tone: "neutral" },
  flagged: { label: "Flagged Signals", tone: "danger" }
};
const FORMAT_LABELS: Record<"pe" | "macho" | "elf", string> = {
  pe: "PE (Windows)",
  macho: "Mach-O (macOS)",
  elf: "ELF (Linux)"
};
const EXTENSIONS_SHOWN = 6;

function extensionBreakdown(extensions: XRay["extensions"]) {
  const ranked = Object.entries(extensions).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  // Keys are stored without their dot ("ps1"); a summary saved before that keeps its dot (".ps1").
  const label = (extension: string) => (extension === "other" || extension.startsWith(".") ? extension : `.${extension}`);
  const shown = ranked.slice(0, EXTENSIONS_SHOWN).map(([extension, count]) => `${count} ${label(extension)}`);
  const more = ranked.length - EXTENSIONS_SHOWN;
  return more > 0 ? `${shown.join(", ")}, ${more} more ${more === 1 ? "type" : "types"}` : shown.join(", ");
}

function safeCliFilename(filename: string) {
  const cleaned = filename.replace(/[^\w.-]/g, "_");
  return cleaned || "download.zip";
}

function verifyCommand(os: "powershell" | "macos" | "linux", filename: string) {
  const name = safeCliFilename(filename);
  if (os === "powershell") return `(Get-FileHash .\\${name} -Algorithm SHA256).Hash`;
  if (os === "macos") return `shasum -a 256 ./${name}`;
  return `sha256sum ./${name}`;
}

function tierClassName(tone: "good" | "warn" | "danger" | "neutral") {
  if (tone === "good") return `${styles.tierPill} ${styles.tierGood}`;
  if (tone === "warn") return `${styles.tierPill} ${styles.tierWarn}`;
  if (tone === "danger") return `${styles.tierPill} ${styles.tierDanger}`;
  return styles.tierPill;
}

/** The one icon slot of the card: every icon in a pillar label or value sits in it, sized by the
 * --xray-icon variable, so on phones icons stack in one column and text starts on one line. */
function IconSlot({ children }: { children: ReactNode }) {
  return <span className={styles.icon}>{children}</span>;
}

function Pillar({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className={styles.pillar}>
      <dt className={styles.pillarLabel}>
        <IconSlot>{icon}</IconSlot>
        {label}
      </dt>
      <dd className={styles.pillarValue}>{children}</dd>
    </div>
  );
}

function ReleaseDiffBanner({ diff }: { diff: PublicReleaseXRayDiff }) {
  const prevLabel = diff.previousVersion ? `v${diff.previousVersion.replace(/^v/i, "")}` : "previous release";
  if (!diff.hasChanges) {
    return (
      <div className={`${styles.diffBanner} ${styles.diffClean}`} role="status">
        <strong>Release Diff vs {prevLabel}:</strong>
        <span>No new outbound hosts, binaries, touchpoints, install hooks, or signing certificate changes.</span>
      </div>
    );
  }
  const items: string[] = [];
  if (diff.addedHosts.length > 0) {
    const sample = diff.addedHosts.slice(0, 3).join(", ");
    items.push(`+${diff.addedHosts.length} outbound ${diff.addedHosts.length === 1 ? "host" : "hosts"} (${sample})`);
  }
  if (diff.addedBinaryCount > 0) {
    items.push(`+${diff.addedBinaryCount} compiled ${diff.addedBinaryCount === 1 ? "binary" : "binaries"}`);
  }
  if (diff.addedUnsignedBinaryCount > 0) {
    items.push(`+${diff.addedUnsignedBinaryCount} unsigned ${diff.addedUnsignedBinaryCount === 1 ? "binary" : "binaries"}`);
  }
  if (diff.addedInstallHooks.length > 0) {
    items.push(`+${diff.addedInstallHooks.length} install ${diff.addedInstallHooks.length === 1 ? "hook" : "hooks"} (${diff.addedInstallHooks.slice(0, 2).join(", ")})`);
  }
  if (diff.addedTouchpoints.length > 0) {
    items.push(`new touchpoints (${diff.addedTouchpoints.map(k => TOUCHPOINT_MAP[k] || k).join(", ")})`);
  }
  if (diff.addedDangerousApkPermissions.length > 0) {
    items.push(`new APK permissions (${diff.addedDangerousApkPermissions.slice(0, 3).join(", ")})`);
  }
  if (diff.addedExfilIndicators.length > 0) {
    items.push(`new exfil indicators (${diff.addedExfilIndicators.slice(0, 2).join(", ")})`);
  }
  if (diff.signerChanged) items.push("code-signing certificate changed");
  if (diff.newlyFlagged) items.push("newly flagged static signals");

  return (
    <div className={`${styles.diffBanner} ${styles.diffDrift}`} role="status">
      <strong>Capability Drift vs {prevLabel}:</strong>
      <span>{items.join(" · ")}</span>
    </div>
  );
}

function ChecksumCopy({ sha256, filename }: { sha256: string; filename: string }) {
  const [copied, setCopied] = useState<"copied" | "failed">();
  const [cliOs, setCliOs] = useState<"powershell" | "macos" | "linux">("powershell");
  const [cliCopied, setCliCopied] = useState(false);
  const value = useRef<HTMLElement>(null);
  useEffect(() => {
    if (copied !== "copied") return;
    const timer = setTimeout(() => setCopied(undefined), 2500);
    return () => clearTimeout(timer);
  }, [copied]);
  useEffect(() => {
    if (!cliCopied) return;
    const timer = setTimeout(() => setCliCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [cliCopied]);
  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(sha256);
      setCopied("copied");
    } catch {
      // Without clipboard access the checksum is selected, ready to copy from the keyboard.
      if (value.current) window.getSelection()?.selectAllChildren(value.current);
      setCopied("failed");
    }
  };
  const cmd = verifyCommand(cliOs, filename);
  const copyCmd = async () => {
    try {
      if (!navigator.clipboard) return;
      await navigator.clipboard.writeText(cmd);
      setCliCopied(true);
    } catch {
      // Clipboard unavailable.
    }
  };
  return (
    <>
      <div className={styles.checksum}>
        <code ref={value} className={styles.hash}>
          {sha256}
        </code>
        <button type="button" className={`button subtle small ${styles.copy}`} onClick={() => void copy()}>
          {copied === "copied" ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          {copied === "copied" ? "Copied" : "Copy SHA-256"}
        </button>
        <p className="small muted" role="status">
          {copied === "failed" ? "Copying is unavailable in this browser. The checksum is selected; copy it with your keyboard." : ""}
        </p>
      </div>
      <div className={styles.cliBox}>
        <div className={styles.cliHead}>
          <span className={styles.cliTitle}>
            <Terminal size={14} aria-hidden="true" />
            Verify download locally
          </span>
          <div className={styles.cliTabs} role="group" aria-label="Verification shell">
            {(
              [
                ["powershell", "PowerShell"],
                ["macos", "macOS"],
                ["linux", "Linux"]
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={styles.cliTab}
                aria-pressed={cliOs === key}
                onClick={() => setCliOs(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.cliCmdRow}>
          <code className={styles.cliCode}>{cmd}</code>
          <button type="button" className="button subtle small" onClick={() => void copyCmd()}>
            {cliCopied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </>
  );
}

function FileXRay({
  file,
  publisher,
  creator,
  refresh,
  refreshing
}: {
  file: PublicFileXRay;
  publisher: { verified: boolean; shippedCount: number; prooflineEarned: boolean };
  creator: { name: string; href: string };
  refresh: () => void;
  refreshing: boolean;
}) {
  const x = file.xray;
  const hidden = x ? x.outboundHostCount - x.outboundHosts.length : 0;
  const touched = x ? TOUCHPOINTS.filter(([key]) => x.touchpoints[key]) : [];
  // With part of the text unscanned, "none" holds only for the text that was read.
  const scanned = x?.textTruncated ? " in scanned text" : "";
  const bin = x?.binaryAnalysis;
  const apk = x?.apkAnalysis;
  const sc = x?.supplyChain;
  const lockAudit = sc?.lockfileAudit;
  const scIssues = sc
    ? [
        ...(sc.hiddenUnicodeDetected ? [{ label: "Hidden Unicode detected", danger: true }] : []),
        ...(sc.bidiControlDetected ? [{ label: "Trojan Source Bidi detected", danger: true }] : []),
        ...(sc.aiPromptInjectionSuspected ? [{ label: "AI prompt-injection pattern", danger: true }] : []),
        ...(sc.deceptiveFilenames ? [{ label: "Deceptive filename", danger: true }] : []),
        ...sc.installHooks.map(hook => ({ label: hook, danger: false })),
        ...sc.exfilIndicators.map(ind => ({ label: ind, danger: true })),
        ...(sc.signatureMatches || []).map(sig => ({ label: sig, danger: true })),
        ...(lockAudit?.maliciousMatches || []).map(match => ({ label: `Malicious dependency: ${match}`, danger: true }))
      ]
    : [];

  return (
    <div className={styles.card}>
      <p className={styles.fileLine}>
        <span className={styles.fileName}>{file.filename}</span>
        <span className="small muted">{marketFileSize(file.size)}</span>
      </p>
      {!x && (
        <div className={styles.pending}>
          <p role="status">Package X-Ray is still generating. Refresh in a moment.</p>
          <button type="button" className={`button subtle small ${styles.refresh}`} disabled={refreshing} onClick={refresh}>
            <ArrowClockwise size={15} aria-hidden="true" />
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      )}
      {x?.textTruncated && (
        <p className={styles.partial}>
          Partial scan: only the first 512 KB of each text file (up to 20 MB total) was scanned, so
          URLs, system touchpoints, and obfuscation checks only cover that portion.
        </p>
      )}
      <dl className={styles.pillars}>
        {x && (
          <>
            <Pillar icon={<Code aria-hidden="true" />} label="Source Readability">
              <span className={styles.lead}>{READABILITY[x.sourceReadability]}</span>
              {x.totalFiles > 0 && <span className="small muted">{extensionBreakdown(x.extensions)}</span>}
              {x.obfuscationSuspected && (
                <span className={styles.notice}>
                  <IconSlot>
                    <Warning aria-hidden="true" />
                  </IconSlot>
                  Obfuscated or heavily minified code detected
                </span>
              )}
            </Pillar>

            {bin && (
              <Pillar icon={<LockSimple aria-hidden="true" />} label="Binary & Code Signing">
                <ul className={styles.chips} aria-label="Binary analysis signals">
                  {bin.signedCount > 0 && (
                    <li className={`${styles.pill} ${styles.pillGood}`}>
                      {bin.signers.length > 0 ? `Code-Signed: ${bin.signers.join(", ")}` : `Code-Signed (${bin.signedCount})`}
                    </li>
                  )}
                  {bin.unsignedCount > 0 && (
                    <li className={`${styles.pill} ${styles.pillWarn}`}>
                      Unsigned {bin.unsignedCount === 1 ? "binary" : `binaries (${bin.unsignedCount})`}
                    </li>
                  )}
                  {bin.formats.map(fmt => (
                    <li key={fmt} className={styles.host}>
                      {FORMAT_LABELS[fmt]}
                    </li>
                  ))}
                  {bin.inspectedCount > 0 && (
                    <li className={bin.packedCount > 0 ? `${styles.pill} ${styles.pillDanger}` : styles.host}>
                      {bin.packedCount > 0
                        ? `Packed suspected (entropy ${bin.maxEntropy.toFixed(2)})`
                        : `Max entropy ${bin.maxEntropy.toFixed(2)} (normal)`}
                    </li>
                  )}
                  {bin.stringsScanned && <li className={styles.pill}>Binary strings scanned</li>}
                </ul>
                {bin.suspiciousApis.length > 0 ? (
                  <span className="small muted">
                    Flagged binary APIs: {bin.suspiciousApis.slice(0, 8).join(", ")}
                  </span>
                ) : (
                  bin.inspectedCount > 0 && (
                    <span className="small muted">
                      {bin.unsignedCount > 0
                        ? "Unsigned binary: OS SmartScreen or Gatekeeper prompt expected on launch."
                        : "0 packed executables · 0 process-injection or keylogging APIs detected."}
                    </span>
                  )
                )}
              </Pillar>
            )}

            {apk && (
              <Pillar icon={<Package aria-hidden="true" />} label="Android APK Manifest">
                <span className={styles.lead}>
                  {apk.packageName || "Android package"}
                  {apk.versionName ? ` (v${apk.versionName})` : ""}
                  {apk.minSdk !== undefined || apk.targetSdk !== undefined
                    ? ` · SDK ${apk.minSdk ?? "?"}-${apk.targetSdk ?? "?"}`
                    : ""}
                  {apk.debuggable ? " · Debuggable build" : " · Release build"}
                </span>
                <ul className={styles.chips} aria-label="Android APK signals">
                  <li className={`${styles.pill} ${apk.signed ? styles.pillGood : styles.pillWarn}`}>
                    {apk.signed ? `Signed APK${apk.signerSubject ? `: ${apk.signerSubject}` : ""}` : "Unsigned APK"}
                  </li>
                  {apk.dangerousPermissions.length === 0 ? (
                    <li className={`${styles.pill} ${styles.pillGood}`}>
                      0 sensitive permissions ({apk.permissionCount} total)
                    </li>
                  ) : (
                    apk.dangerousPermissions.map(perm => (
                      <li key={perm} className={`${styles.pill} ${styles.pillWarn}`}>
                        {perm}
                      </li>
                    ))
                  )}
                </ul>
                {apk.signerSha256 && (
                  <span className="small muted">Cert SHA-256: {apk.signerSha256.slice(0, 16)}…</span>
                )}
              </Pillar>
            )}

            {sc && (
              <Pillar icon={<ShieldCheck aria-hidden="true" />} label="AI & Supply-Chain Shield">
                {scIssues.length === 0 ? (
                  <ul className={styles.chips} aria-label="Supply-chain checks">
                    <li className={`${styles.pill} ${styles.pillGood}`}>0 hidden Unicode</li>
                    <li className={`${styles.pill} ${styles.pillGood}`}>0 Bidi / Trojan Source</li>
                    <li className={`${styles.pill} ${styles.pillGood}`}>0 install / IDE auto-run hooks</li>
                    <li className={`${styles.pill} ${styles.pillGood}`}>0 infostealer / webhook sinks</li>
                    {lockAudit && (
                      <li className={lockAudit.feedState === "unavailable" ? styles.pill : `${styles.pill} ${styles.pillGood}`}>
                        {lockAudit.feedState === "unavailable"
                          ? `Lockfiles parsed: ${lockAudit.auditedCount} ${lockAudit.auditedCount === 1 ? "dep" : "deps"}`
                          : `Lockfiles audited: ${lockAudit.auditedCount} ${lockAudit.auditedCount === 1 ? "dep" : "deps"} · 0 malicious`}
                      </li>
                    )}
                  </ul>
                ) : (
                  <ul className={styles.chips} aria-label="Supply-chain signals">
                    {scIssues.map(item => (
                      <li key={item.label} className={`${styles.pill} ${item.danger ? styles.pillDanger : styles.pillWarn}`}>
                        {item.label}
                      </li>
                    ))}
                    {lockAudit && (
                      <li
                        className={
                          lockAudit.maliciousCount > 0
                            ? `${styles.pill} ${styles.pillWarn}`
                            : lockAudit.feedState === "unavailable"
                              ? styles.pill
                              : `${styles.pill} ${styles.pillGood}`
                        }
                      >
                        {lockAudit.maliciousCount > 0
                          ? `Lockfiles audited: ${lockAudit.auditedCount} ${lockAudit.auditedCount === 1 ? "dep" : "deps"} · ${lockAudit.maliciousCount} ${lockAudit.maliciousCount === 1 ? "match" : "matches"}`
                          : lockAudit.feedState === "unavailable"
                            ? `Lockfiles parsed: ${lockAudit.auditedCount} ${lockAudit.auditedCount === 1 ? "dep" : "deps"}`
                            : `Lockfiles audited: ${lockAudit.auditedCount} ${lockAudit.auditedCount === 1 ? "dep" : "deps"} · 0 malicious`}
                      </li>
                    )}
                  </ul>
                )}
                {lockAudit && lockAudit.ecosystems.length > 0 && (
                  <span className="small muted">
                    {lockAudit.feedState === "unavailable"
                      ? `Parsed ${lockAudit.ecosystems.join(", ")} manifests; OpenSSF malicious-packages snapshot is syncing.`
                      : `Audited ${lockAudit.ecosystems.join(", ")} manifests locally against Foundry's OpenSSF malicious-packages index.`}
                  </span>
                )}
              </Pillar>
            )}

            <Pillar icon={<Globe aria-hidden="true" />} label="Network Footprint">
              {x.outboundHosts.length === 0 ? (
                <span className={styles.lead}>No outbound URLs detected{scanned}</span>
              ) : (
                <ul className={styles.chips} aria-label="Hostnames named in the package">
                  {x.outboundHosts.map(host => (
                    <li key={host} className={styles.host}>
                      {host}
                    </li>
                  ))}
                  {x.outboundHostsTruncated && hidden > 0 && <li className={styles.more}>+{hidden} more</li>}
                </ul>
              )}
              {bin?.stringsScanned && (
                <span className="small muted">Scanned across source files and compiled binary strings.</span>
              )}
            </Pillar>
            <Pillar icon={<Gear aria-hidden="true" />} label="System Touchpoints">
              {touched.length === 0 ? (
                <span className={styles.lead}>No system touchpoints detected{scanned}</span>
              ) : (
                <ul className={styles.chips} aria-label="System touchpoints">
                  {touched.map(([key, label]) => (
                    <li key={key} className={styles.pill}>
                      {label}
                    </li>
                  ))}
                </ul>
              )}
              <span className="small muted">Automated static summary of package files (no code executed).</span>
            </Pillar>
          </>
        )}
        <Pillar icon={<Fingerprint aria-hidden="true" />} label="Cryptographic Integrity">
          {file.sha256 ? (
            <ChecksumCopy sha256={file.sha256} filename={file.filename} />
          ) : (
            <span className="small muted">No SHA-256 checksum is recorded for this file.</span>
          )}
        </Pillar>
        <Pillar icon={<SealCheck aria-hidden="true" />} label="Publisher Trust">
          <span className={styles.publisher}>
            {publisher.prooflineEarned && (
              <ProoflineBadge size="hero" iconSize={18} className={styles.proofline} />
            )}
            {publisher.verified && (
              <span className={styles.verified}>
                <IconSlot>
                  <SealCheck weight="fill" aria-hidden="true" />
                </IconSlot>
                Verified Creator
              </span>
            )}
            {publisher.shippedCount > 0 && <span className="small muted">{publisher.shippedCount} shipped on Foundry</span>}
            <Link className="text-link" to={creator.href}>
              {creator.name}
            </Link>
          </span>
        </Pillar>
      </dl>
    </div>
  );
}

function ProofAndEmbedBar({ verification }: { verification: PublicXRayVerification }) {
  const [embedOpen, setEmbedOpen] = useState(false);
  const [style, setStyle] = useState<"pill" | "card">("pill");
  const [copiedKey, setCopiedKey] = useState<"md" | "html">();

  useEffect(() => {
    if (!copiedKey) return;
    const timer = setTimeout(() => setCopiedKey(undefined), 2000);
    return () => clearTimeout(timer);
  }, [copiedKey]);

  const markdown = style === "pill" ? verification.markdownPill : verification.markdownCard;
  const html = style === "pill" ? verification.htmlPill : verification.htmlCard;
  const previewUrl = style === "pill" ? verification.badgePillUrl : verification.badgeCardUrl;

  const copySnippet = async (kind: "md" | "html", value: string) => {
    try {
      if (!navigator.clipboard) return;
      await navigator.clipboard.writeText(value);
      setCopiedKey(kind);
    } catch {
      // Clipboard unavailable.
    }
  };

  return (
    <div className={styles.proofWrap}>
      <div className={styles.proofBar}>
        <div className={styles.proofActions}>
          <a
            className={`button subtle small ${styles.proofAction}`}
            href={verification.attestationUrl}
            target="_blank"
            rel="noopener noreferrer"
            download
          >
            <DownloadSimple size={15} aria-hidden="true" />
            Download Signed Attestation (.json)
          </a>
          <button
            type="button"
            className={`button subtle small ${styles.proofAction}`}
            aria-expanded={embedOpen}
            onClick={() => setEmbedOpen(open => !open)}
          >
            <Code size={15} aria-hidden="true" />
            Embed README Badge
            {embedOpen ? <CaretUp size={13} aria-hidden="true" /> : <CaretDown size={13} aria-hidden="true" />}
          </button>
        </div>
        <div className={styles.proofLinks}>
          <a
            className="small text-link"
            href={verification.publicKeysUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Public Keys (/.well-known)
          </a>
          <Link className={`small text-link ${styles.explain}`} to="/help/foundry/security-and-trust#package-xray">
            How Package X-Ray works
          </Link>
        </div>
      </div>
      {embedOpen && (
        <div className={styles.embedDrawer}>
          <div className={styles.cliHead}>
            <span className={styles.cliTitle}>Live Embeddable Package X-Ray SVG Badge</span>
            <div className={styles.cliTabs} role="group" aria-label="Badge style">
              <button
                type="button"
                className={styles.cliTab}
                aria-pressed={style === "pill"}
                onClick={() => setStyle("pill")}
              >
                Compact Pill
              </button>
              <button
                type="button"
                className={styles.cliTab}
                aria-pressed={style === "card"}
                onClick={() => setStyle("card")}
              >
                Full Card
              </button>
            </div>
          </div>
          <div className={styles.badgePreviewWell}>
            <img
              src={previewUrl}
              alt="Foundry Package X-Ray badge preview"
              className={styles.badgePreviewImg}
            />
          </div>
          <div className={styles.snippetGroup}>
            <span className={styles.cliTitle}>Markdown (GitHub README / Docs)</span>
            <div className={styles.cliCmdRow}>
              <code className={styles.cliCode}>{markdown}</code>
              <button
                type="button"
                className="button subtle small"
                onClick={() => void copySnippet("md", markdown)}
              >
                {copiedKey === "md" ? "Copied" : "Copy MD"}
              </button>
            </div>
          </div>
          <div className={styles.snippetGroup}>
            <span className={styles.cliTitle}>HTML (Website / Storefront)</span>
            <div className={styles.cliCmdRow}>
              <code className={styles.cliCode}>{html}</code>
              <button
                type="button"
                className="button subtle small"
                onClick={() => void copySnippet("html", html)}
              >
                {copiedKey === "html" ? "Copied" : "Copy HTML"}
              </button>
            </div>
          </div>
          <p className="small muted" style={{ margin: 0 }}>
            Attestations are signed with Foundry&apos;s Ed25519 key and verifiable offline via{" "}
            <code>/.well-known/foundry-xray-keys.json</code>. Badges update automatically on every new release.
          </p>
        </div>
      )}
    </div>
  );
}

/** Product page: an automated static summary of each file in the latest release. It shows
 * counts, flags, binary/APK capabilities, supply-chain checks and public hostnames only, never the package's code. */
export function PackageXRay({ productId, creator }: { productId: string; creator: { name: string; href: string } }) {
  const state = useProductXRay(productId);
  const [chosen, setChosen] = useState(0);
  if (state.error) {
    if (state.error instanceof ServiceError && state.error.code === "NOT_FOUND") return null;
    return <ErrorBox error={state.error} retry={() => void state.refresh()} />;
  }
  const files = state.data?.files || [];
  if (!state.data || !files.length) return null;
  const index = Math.min(chosen, files.length - 1), file = files[index];
  const tier = file.xray?.trustTier ? TRUST_TIER_META[file.xray.trustTier] : undefined;
  return (
    <section className={styles.xray} aria-labelledby="package-xray-heading">
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h3 id="package-xray-heading">
            <PackageXRayBadge size="hero" sha256={file.sha256} />
          </h3>
          {tier && <span className={tierClassName(tier.tone)}>{tier.label}</span>}
        </div>
        <div className={styles.headerMeta}>
          {state.data.releaseVersion && (
            <p className={`small muted ${styles.version}`}>Version {state.data.releaseVersion}</p>
          )}
          {file.xray?.version === "2.0.0" && <span className={styles.engineChip}>X-Ray v2</span>}
        </div>
      </div>
      {state.data.releaseDiff && <ReleaseDiffBanner diff={state.data.releaseDiff} />}
      {files.length > 1 && (
        <div className={styles.files} role="group" aria-label="Release file">
          {files.map((item, position) => (
            <button
              key={item.fileId}
              type="button"
              className={styles.fileButton}
              aria-pressed={position === index}
              onClick={() => setChosen(position)}
            >
              {item.filename}
            </button>
          ))}
        </div>
      )}
      <FileXRay
        key={file.fileId}
        file={file}
        publisher={state.data.publisher}
        creator={creator}
        refresh={() => void state.refresh()}
        refreshing={state.refreshing}
      />
      {state.data.verification ? (
        <ProofAndEmbedBar verification={state.data.verification} />
      ) : (
        <Link className={`small text-link ${styles.explain}`} to="/help/foundry/security-and-trust#package-xray">
          How Package X-Ray works
        </Link>
      )}
    </section>
  );
}
