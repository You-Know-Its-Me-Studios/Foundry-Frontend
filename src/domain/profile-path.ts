/** A profile's public address: its slug once it has one, otherwise its id (which redirects to the slug). */
type ProfileAddress = { id: string; slug?: string };
const segment = (profile: ProfileAddress) => encodeURIComponent(profile.slug || profile.id);
export const profilePath = (profile: ProfileAddress) => `/people/${segment(profile)}`;
export const portfolioPath = (profile: ProfileAddress) => `/portfolio/${segment(profile)}`;
/** Whether a route segment names this profile by id, current slug or not at all. */
export const addressesProfile = (profile: ProfileAddress, value: string | undefined) =>
  !!value && (profile.id === value || profile.slug === value);
