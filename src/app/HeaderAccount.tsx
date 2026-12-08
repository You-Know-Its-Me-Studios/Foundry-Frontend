import { useLocation } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { FamilyBarSignedOut } from "../components/FamilyBar";
import { NotificationMenu } from "../components/NotificationMenu";
import { AccountMenu, DrawerAccount } from "../components/shell/AccountMenu";
import { FeedbackButton } from "../platform/FeedbackDialog";
import { AmityHeaderButton } from "../amity/AmityWidget";
import { authenticationPath } from "../domain/application";
import type { Profile } from "../domain/models";
import { authClient } from "../services/api";
import { useApp, usePerson } from "./state";
import { profilePath } from "../domain/profile-path";

/** The right of Foundry's family bar after the theme control: Amity, Feedback, Notifications and
 * the account, or Sign In and Sign Up while the session resolves and for visitors. */
export function HeaderAccount() {
  const person = usePerson();
  const { appLoading, mfaChallenge, application } = useApp();
  const location = useLocation();
  if (appLoading)
    return (
      <FamilyBarSignedOut
        signIn={authenticationPath("/sign-in", application)}
        signUp={authenticationPath("/register", application)}
      />
    );
  if (mfaChallenge)
    return (
      <Link
        className="family-bar-signin"
        to={authenticationPath("/sign-in/mfa", application, location.pathname + location.search)}
      >
        Complete Sign-In
      </Link>
    );
  const next = location.pathname + location.search;
  const signUpNext = location.pathname === "/" && !location.search ? undefined : next;
  if (!person)
    return (
      <FamilyBarSignedOut
        signIn={authenticationPath("/sign-in", application, next)}
        signUp={authenticationPath("/register", application, signUpNext)}
      />
    );
  // Discard open-menu, avatar and task state when the authorized account changes.
  return <MemberControls key={`${application}:${person.id}`} person={person} />;
}

function MemberControls({ person }: { person: Profile }) {
  const { application } = useApp();
  const navigate = useNavigate();
  return (
    <>
      {application === "foundry" && <AmityHeaderButton surface="foundry" />}
      <FeedbackButton />
      <NotificationMenu app="foundry" />
      <AccountMenu
        app="foundry"
        person={{
          name: person.name,
          handle: person.handle,
          avatar: person.avatar,
          avatarMediaId: person.avatarMediaId,
          profilePath: profilePath(person)
        }}
        onSignOut={async () => {
          await authClient.logout();
          navigate(authenticationPath("/sign-in", application), { replace: true });
        }}
      />
    </>
  );
}

/** The account section of Foundry's phone drawer. */
export function HeaderDrawerAccount() {
  const person = usePerson();
  const { appLoading, mfaChallenge, application } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const next = location.pathname + location.search;
  const signUpNext = location.pathname === "/" && !location.search ? undefined : next;
  const signedIn = !!person && !mfaChallenge && !appLoading;
  return (
    <DrawerAccount
      app="foundry"
      signedIn={signedIn}
      onSignOut={async () => {
        await authClient.logout();
        navigate(authenticationPath("/sign-in", application), { replace: true });
      }}
      signIn={authenticationPath("/sign-in", application, appLoading ? undefined : next)}
      signUp={authenticationPath("/register", application, appLoading ? undefined : signUpNext)}
    />
  );
}
