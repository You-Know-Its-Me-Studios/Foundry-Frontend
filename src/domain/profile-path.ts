/** A profile's public address: its slug once it has one, otherwise its id (which redirects to the slug). */
type ProfileAddress = { id: string; slug?: string };
const segment = (profile: ProfileAddress) => encodeURIComponent(profile.slug || profile.id);
export const profilePath = (profile: ProfileAddress) => `/people/${segment(profile)}`;
export const portfolioPath = (profile: ProfileAddress) => `/portfolio/${segment(profile)}`;
/** Whether a route segment names this profile: its id, its current slug, or an earlier
 * slug the server resolved to it for this same address. */
export const addressesProfile = (
  profile: ProfileAddress,
  value: string | undefined,
  resolved?: { address: string; profileId: string }
) =>
  !!value &&
  (profile.id === value ||
    profile.slug === value ||
    (resolved?.address === value && resolved.profileId === profile.id));
