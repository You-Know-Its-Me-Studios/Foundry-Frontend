import "./storage-retention.css";
import { useEffect, useRef } from "react";
import { Link } from "../components/ApplicationNavigation";
import { useResource } from "../app/useResource";
import { request } from "../services/api";
import { ErrorBox } from "../components/ui";
import { SectionLoader } from "../components/loading/Loaders";

/** Storage usage summary. Files themselves are managed in My Files. */
type Retention = {
  designation?: string;
  tier?: string;
  usedBytes: number;
  protectedBytes: number;
  limitBytes: number | null;
  deadline?: string;
  overQuota: boolean;
  nextAllowanceAt?: string;
  nextStorageBytes?: number;
};
const size = (bytes: number) =>
  `${(bytes / 1e9).toLocaleString(undefined, { maximumFractionDigits: 3 })} GB`;
export function StorageRetention() {
  const state = useResource(
    signal => request<Retention>("/files/retention", "GET", undefined, { signal }),
    "storage-retention"
  );
  const value = state.data;
  // The storage popover closes on Escape or a press outside it, like other menus.
  const meter = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (meter.current?.open && !meter.current.contains(event.target as Node)) meter.current.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && meter.current?.open) {
        meter.current.open = false;
        meter.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  if (!value)
    return state.loading ? (
      <SectionLoader label="Loading storage…" />
    ) : (
      <aside className="info-box">
        <ErrorBox error={state.error} retry={() => void state.refresh()} />
      </aside>
    );
  const nearLimit =
    value.overQuota || (value.limitBytes !== null && value.usedBytes >= value.limitBytes * 0.85);
  // Usually a compact meter beside the heading; the full panel only when storage needs attention.
  if (!nearLimit)
    return (
      <details className="storage-meter" ref={meter}>
        <summary>
          <span>Storage</span>
          <span>
            {(value.usedBytes / 1e9).toFixed(2)} GB /{" "}
            {value.limitBytes === null
              ? "Unlimited"
              : `${Number((value.limitBytes / 1e9).toFixed(2))} GB`}
          </span>
          {value.limitBytes !== null && (
            <progress
              aria-label="Storage used"
              max={value.limitBytes || 1}
              value={Math.min(value.usedBytes, value.limitBytes || 1)}
            />
          )}
        </summary>
        <div className="storage-meter-details">
          <StorageDetails value={value} />
        </div>
      </details>
    );
  return (
    <section className="storage-summary panel">
      <div className="section-heading">
        <h2>
          Storage: {(value.usedBytes / 1e9).toFixed(2)} GB used /{" "}
          {value.limitBytes === null
            ? "Unlimited"
            : `${Number((value.limitBytes / 1e9).toFixed(2))} GB included`}
        </h2>
        <span>
          {value.designation ||
            (value.tier ? value.tier[0].toUpperCase() + value.tier.slice(1) : "Membership")}
        </span>
      </div>
      {value.limitBytes !== null && (
        <progress
          aria-label="Storage used"
          max={value.limitBytes || 1}
          value={Math.min(value.usedBytes, value.limitBytes || 1)}
        />
      )}
      <details className="storage-retention" open={value.overQuota || undefined}>
        <summary>Storage Details</summary>
        <StorageDetails value={value} />
      </details>
    </section>
  );
}
function StorageDetails({ value }: { value: Retention }) {
  return (
    <>
      <p>
        Your storage covers everything you upload across Foundry, Alloy, courses and the
        Marketplace, including older versions and resized copies.
      </p>
      {value.protectedBytes > 0 && (
        <p>
          Files kept for buyer deliveries ({size(value.protectedBytes)}) are stored separately and
          don’t count toward your storage.
        </p>
      )}
      <p>
        If you go over your storage allowance, your existing files stay readable and exportable, and
        new uploads are paused until you free space or upgrade. Foundry never deletes your files
        automatically on downgrade. Buyer deliveries and signed records stay protected separately.
      </p>
      {value.overQuota && (
        <p role="status">
          You’re over your storage allowance, so new uploads are paused. Download or remove files
          you no longer need, or restore a higher plan to resume uploading. Existing files remain
          safe and readable.
        </p>
      )}
      {!value.overQuota && value.nextStorageBytes !== undefined && (
        <p>
          When your paid plan ends
          {value.nextAllowanceAt && (
            <>
              {" "}
              on{" "}
              <time dateTime={value.nextAllowanceAt}>
                {new Date(value.nextAllowanceAt).toLocaleDateString()}
              </time>
            </>
          )}
          , your storage becomes {size(value.nextStorageBytes)}. Existing files remain readable and
          exportable; new uploads pause only if you are over quota.
        </p>
      )}
      <Link className="button subtle" to="/pricing">
        Compare Plans
      </Link>
    </>
  );
}
