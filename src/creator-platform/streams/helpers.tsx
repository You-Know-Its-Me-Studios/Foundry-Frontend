export function initialsFor(label: string): string {
  const parts = (label || "F").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  return (parts[0] ?? "F").slice(0, 2).toUpperCase();
}

export function formatElapsed(startedAt: string | null, nowMs: number): string {
  if (!startedAt) return "00:00:00";
  const sec = Math.max(0, Math.floor((nowMs - Date.parse(startedAt)) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatVideoOffset(seconds: number | null | undefined): string | null {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return null;
  const whole = Math.floor(seconds);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatRelativeAge(iso: string | null | undefined, nowMs: number): string {
  if (!iso) return "";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatStackLine(engine: string, aiTool: string, artTool: string): string {
  return [engine, aiTool, artTool].map((v) => v.trim()).filter(Boolean).join(" / ");
}

export function ShippedPips({ shippedCount, isLive }: { shippedCount: number; isLive?: boolean }) {
  const filled = Math.min(8, Math.max(0, shippedCount));
  if (filled === 0 && !isLive) return null;
  return (
    <span className="cwm-pips" aria-hidden="true">
      {Array.from({ length: filled }).map((_, i) => (
        <span key={i} className="cwm-pip is-done" />
      ))}
      {isLive && <span className="cwm-pip is-building" />}
    </span>
  );
}
