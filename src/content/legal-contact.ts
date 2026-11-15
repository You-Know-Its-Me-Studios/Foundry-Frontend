/** Business-domain delivery must be provisioned before changing this setting.
 * Historical published agreements keep their original contact and digest. */
export const INTENDED_LEGAL_CONTACT_EMAIL = "legal@joinfoundry.xyz";
const configured = import.meta.env.VITE_LEGAL_CONTACT_EMAIL as string | undefined;
export const legalContactEmail = configured && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@joinfoundry\.xyz$/i.test(configured)
  ? configured
  : "youknowitsmestudios@gmail.com";
