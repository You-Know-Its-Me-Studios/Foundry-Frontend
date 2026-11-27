import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowClockwise,
  Check,
  Code,
  Copy,
  Fingerprint,
  Gear,
  Globe,
  SealCheck,
  Warning
} from "@/components/icons";
import { PackageXRayMark, PROOFLINE_APPROVED_LABEL, ProoflineMark } from "./BrandMarks";
import { useExpansion } from "../app/expansion";
import type { ResourceOptions } from "../app/resources";
import { ServiceError } from "../domain/models";
import { trustApi, type PackageXRay as XRay, type PublicFileXRay } from "../services/trust";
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
const EXTENSIONS_SHOWN = 6;

function extensionBreakdown(extensions: XRay["extensions"]) {
  const ranked = Object.entries(extensions).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  // Keys are stored without their dot ("ps1"); a summary saved before that keeps its dot (".ps1").
  const label = (extension: string) => (extension === "other" || extension.startsWith(".") ? extension : `.${extension}`);
  const shown = ranked.slice(0, EXTENSIONS_SHOWN).map(([extension, count]) => `${count} ${label(extension)}`);
  const more = ranked.length - EXTENSIONS_SHOWN;
  return more > 0 ? `${shown.join(", ")}, ${more} more ${more === 1 ? "type" : "types"}` : shown.join(", ");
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

function ChecksumCopy({ sha256 }: { sha256: string }) {
  const [copied, setCopied] = useState<"copied" | "failed">();
  const value = useRef<HTMLElement>(null);
  useEffect(() => {
    if (copied !== "copied") return;
    const timer = setTimeout(() => setCopied(undefined), 2500);
    return () => clearTimeout(timer);
  }, [copied]);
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
  return (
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
  return (
    <div className={styles.card}>
      <p className={styles.fileLine}>
        <span className={styles.fileName}>{file.filename}</span>
        <span className="small muted">{marketFileSize(file.size)}</span>
      </p>
      {!x && (
        <div className={styles.pending}>
          <p role="status">Static inspection summary is generating. Refresh in a moment.</p>
          <button type="button" className={`button subtle small ${styles.refresh}`} disabled={refreshing} onClick={refresh}>
            <ArrowClockwise size={15} aria-hidden="true" />
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      )}
      {x?.textTruncated && (
        <p className={styles.partial}>
          Partial scan: large text files were read only in part (the first 512 KB of each file, up to 20 MB in all), so outbound URLs,
          system touchpoints and obfuscation cover only the scanned text.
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
          {file.sha256 ? <ChecksumCopy sha256={file.sha256} /> : <span className="small muted">No SHA-256 checksum is recorded for this file.</span>}
        </Pillar>
        <Pillar icon={<SealCheck aria-hidden="true" />} label="Publisher Trust">
          <span className={styles.publisher}>
            {publisher.prooflineEarned && (
              <span className={styles.proofline}>
                <IconSlot>
                  <ProoflineMark earned label={PROOFLINE_APPROVED_LABEL} title={PROOFLINE_APPROVED_LABEL} />
                </IconSlot>
                Proofline Approved
              </span>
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

/** Product page: an automated static summary of each file in the latest release. It shows
 * counts, flags and public hostnames only, never the package's code. */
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
  return (
    <section className={styles.xray} aria-labelledby="package-xray-heading">
      <div className={styles.header}>
        <h3 id="package-xray-heading">
          <PackageXRayMark size={24} /> Package X-Ray
        </h3>
        {state.data.releaseVersion && (
          <p className={`small muted ${styles.version}`}>Version {state.data.releaseVersion}</p>
        )}
      </div>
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
      <Link className={`small text-link ${styles.explain}`} to="/help/foundry/security-and-trust#package-xray">
        How Package X-Ray works
      </Link>
    </section>
  );
}
