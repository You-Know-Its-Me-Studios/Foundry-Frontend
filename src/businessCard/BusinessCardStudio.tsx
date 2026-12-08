import { lazy, Suspense } from "react";
import { PageFrame } from "../components/PageFrame";
import { PageLoader } from "../components/loading/Loaders";
import { RequireSession } from "../components/ui";
import { useApp, usePerson } from "../app/state";

const BusinessCardSettings = lazy(() =>
  import("./BusinessCardSettings").then(module => ({ default: module.BusinessCardSettings }))
);
const GuestCardTryout = lazy(() =>
  import("./GuestCardTryout").then(module => ({ default: module.GuestCardTryout }))
);

/** Single canonical `/business-card` studio: signed-in members open their saved card studio directly;
 * signed-out visitors get the interactive tryout without a middle handoff page. */
export function BusinessCardStudio() {
  const person = usePerson();
  const { appLoading, mfaChallenge } = useApp();

  if (appLoading) {
    return <PageLoader label="Loading 3D Business Card Studio…" />;
  }
  if (mfaChallenge) {
    return <RequireSession>{null}</RequireSession>;
  }

  return (
    <Suspense fallback={<PageLoader label="Loading 3D Business Card Studio…" />}>
      {person ? (
        <PageFrame className="workspace-main workspace-frame operational-page">
          <div className="account-workspace">
            <BusinessCardSettings />
          </div>
        </PageFrame>
      ) : (
        <GuestCardTryout />
      )}
    </Suspense>
  );
}
