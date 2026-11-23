/** A free product someone downloaded without an account and asked to save to the library of the
 * account they create next. It is bound to that account at registration and cleared by any other
 * sign-in or by signing out, so nobody else on the same browser can claim it. */
export interface PendingSave {
  productId: string;
  licenseId: string;
  acceptanceText: string;
  acceptedAt: string;
  /** Set when the account is created in the same browser; only that account may claim it. */
  profileId?: string;
}
const KEY = "foundry.marketplace.pendingSave";
const PENDING_DAYS = 7;

function read(): PendingSave | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "null") as PendingSave | null;
    if (value && Date.now() - Date.parse(value.acceptedAt) > PENDING_DAYS * 86400000) {
      localStorage.removeItem(KEY);
      return null;
    }
    return value;
  } catch {
    return null;
  }
}
function write(value: PendingSave) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function readPendingSave(productId: string) {
  const value = read();
  return value?.productId === productId ? value : null;
}
/** Records a fresh choice, not yet tied to any account. */
export function startPendingSave(value: Omit<PendingSave, "profileId">) {
  return write(value);
}
/** Ties an unbound choice to the account just created. */
export function bindPendingSave(profileId: string) {
  const value = read();
  if (value && !value.profileId) write({ ...value, profileId });
}
export function clearPendingSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* Storage is unavailable, so nothing was saved. */
  }
}
