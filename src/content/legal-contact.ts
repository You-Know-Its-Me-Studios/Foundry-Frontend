/** Confirmed business contacts for current UI and correspondence. Original
 * acceptance digests remain distinct from any administratively corrected copy. */
export const LEGAL_CONTACT_EMAIL = "legal@joinfoundry.xyz";
export const SUPPORT_CONTACT_EMAIL = "support@joinfoundry.xyz";
const contactEmail = (configured: string | undefined, fallback: string) =>
  configured && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@joinfoundry\.xyz$/i.test(configured)
    ? configured
    : fallback;
export const legalContactEmail = contactEmail(import.meta.env.VITE_LEGAL_CONTACT_EMAIL, LEGAL_CONTACT_EMAIL);
export const supportContactEmail = contactEmail(import.meta.env.VITE_SUPPORT_CONTACT_EMAIL, SUPPORT_CONTACT_EMAIL);
/** Display current correspondence details without recording an acceptance. */
export const policyContactText = (text: string, recordedContact: string) =>
  recordedContact && recordedContact !== supportContactEmail
    ? text.replaceAll(recordedContact, legalContactEmail)
    : text;
