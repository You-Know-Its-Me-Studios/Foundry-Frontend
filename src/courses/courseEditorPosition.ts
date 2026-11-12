import { subscribeSessionControl } from "../services/application";

const prefix = "foundry:course-view:v1:";
let epoch = 0;
const revoked = new Map<string, number>();
subscribeSessionControl((applications, profileId) => {
  if (!applications.includes("foundry")) return [];
  if (profileId) revoked.set(profileId, (revoked.get(profileId) || 0) + 1);
  else epoch++;
  try {
    for (const key of Object.keys(sessionStorage))
      if (
        [prefix, "foundry:course-position:"].some(value =>
          key.startsWith(profileId ? `${value}${profileId}:` : value)
        )
      )
        sessionStorage.removeItem(key);
  } catch {
    /* Positions are optional; mounted writers are invalidated above. */
  }
  return [];
});

/** Store positions only, independently of draft content and save acknowledgements. */
export function courseViewStorage(profileId?: string | null, courseId?: string) {
  const currentEpoch = epoch,
    profileEpoch = profileId ? revoked.get(profileId) || 0 : 0;
  const available = () =>
    !!profileId &&
    !!courseId &&
    epoch === currentEpoch &&
    (revoked.get(profileId) || 0) === profileEpoch;
  const key = (part: string) => `${prefix}${profileId}:${courseId}:${part}`;
  return {
    read(part: string): unknown {
      if (!available()) return undefined;
      try {
        const raw = sessionStorage.getItem(key(part));
        return raw ? JSON.parse(raw) : undefined;
      } catch {
        return undefined;
      }
    },
    write(part: string, value: unknown) {
      if (!available()) return;
      try {
        sessionStorage.setItem(key(part), JSON.stringify(value));
      } catch {
        /* Editing remains available when browser position storage is unavailable. */
      }
    }
  };
}
