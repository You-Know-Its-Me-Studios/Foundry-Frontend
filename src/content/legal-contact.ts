/** Confirmed business contacts. Historical published agreements retain their
 * recorded contact details and digest; current UI uses these configured values. */
export const LEGAL_CONTACT_EMAIL = "legal@joinfoundry.xyz";
export const SUPPORT_CONTACT_EMAIL = "support@joinfoundry.xyz";
const contactEmail = (configured: string | undefined, fallback: string) =>
  configured && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@joinfoundry\.xyz$/i.test(configured)
    ? configured
    : fallback;
export const legalContactEmail = contactEmail(import.meta.env.VITE_LEGAL_CONTACT_EMAIL, LEGAL_CONTACT_EMAIL);
export const supportContactEmail = contactEmail(import.meta.env.VITE_SUPPORT_CONTACT_EMAIL, SUPPORT_CONTACT_EMAIL);
