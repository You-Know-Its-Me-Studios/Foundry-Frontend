export const PURCHASE_CONFIRMATION_PHRASE = "CONFIRM";

export type PurchaseConfirmationPayload = {
  intentAccepted: true;
  typedConfirmation: string;
  renewalAccepted?: boolean;
  digitalDeliveryAccepted?: boolean;
  deviceFingerprint?: string;
};

/** Derives a stable, deterministic >=32-character hex device fingerprint from standard browser
 * hardware/software attributes (screen, timezone, language, concurrency, UA) with zero cookies
 * and zero third-party services. Compatible with Visa Compelling Evidence 3.0 requirements. */
function hashStringHex(input: string): string {
  // Dual 64-bit-like FNV-1a mix producing 32 lowercase hex chars synchronously even when crypto.subtle is unavailable.
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
    h3 = Math.imul(h3 ^ (c ^ 0x55), 0xc2b2ae35);
    h4 = Math.imul(h4 ^ (c * 31 + i), 0x27d4eb2f);
  }
  return [h1, h2, h3, h4]
    .map(n => (n >>> 0).toString(16).padStart(8, "0"))
    .join("");
}

export function collectBrowserDeviceFingerprint(): string | undefined {
  if (typeof window === "undefined" || typeof navigator === "undefined") return undefined;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const scr = typeof window.screen !== "undefined"
      ? `${window.screen.width}x${window.screen.height}x${window.screen.colorDepth}`
      : "";
    const signals = [
      navigator.userAgent || "",
      navigator.language || "",
      navigator.platform || "",
      String(navigator.hardwareConcurrency || ""),
      String(window.devicePixelRatio || ""),
      scr,
      tz
    ].join("|");
    return `fdp_${hashStringHex(signals)}`;
  } catch {
    return undefined;
  }
}

export function isTypedConfirmationValid(value: string): boolean {
  return value.trim().toUpperCase() === PURCHASE_CONFIRMATION_PHRASE;
}
