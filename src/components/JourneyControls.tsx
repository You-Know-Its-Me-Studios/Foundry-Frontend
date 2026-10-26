import { Link, useLocation } from "react-router-dom";
import type { Profile, ServiceError } from "../domain/models";
import { Field, Modal, Avatar, ErrorBox, Pending } from "./ui";
export const intentionOptions = [
  ["collaborate", "Collaborating on Projects"],
  ["recruit", "Recruiting Collaborators"],
  ["learn", "Learning"],
  ["buy", "Buying Products"],
  ["sell", "Selling Products"],
] as const;
export function Intentions({
  value,
  onChange,
}: {
  value: NonNullable<Profile["intentions"]>;
  onChange: (v: NonNullable<Profile["intentions"]>) => void;
}) {
  return (
    <fieldset>
      <legend>What Would You Like to Do?</legend>
      {intentionOptions.map(([id, title]) => (
        <label className="check-row" key={id}>
          <input
            type="checkbox"
            checked={value.includes(id)}
            onChange={(e) =>
              onChange(
                e.target.checked
                  ? [...value, id]
                  : value.filter((v) => v !== id),
              )
            }
          />
          <span>{title}</span>
        </label>
      ))}
    </fieldset>
  );
}
export function ProfileVisibility({
  value,
  onChange,
}: {
  value: Profile["visibility"];
  onChange: (v: Profile["visibility"]) => void;
}) {
  return (
    <fieldset>
      <legend>Who Can Discover Your Profile?</legend>
      {[
        ["private", "Keep My Profile Private"],
        ["members", "Signed-In Members"],
        ["public", "Everyone in People"],
      ].map(([id, title]) => (
        <label className="radio-option" key={id}>
          <input
            type="radio"
            name="profile-visibility"
            checked={value === id}
            onChange={() => onChange(id as Profile["visibility"])}
          />
          <span>{title}</span>
        </label>
      ))}
    </fieldset>
  );
}
export function ProfilePreview({
  profile,
  onClose,
  onPublish,
  pending,
  error,
  onCorrect,
}: {
  profile: Profile;
  onClose: () => void;
  onPublish?: () => void;
  pending?: boolean;
  error?: ServiceError;
  onCorrect?: (field: string) => void;
}) {
  return (
    <Modal title="Preview Your Profile" onClose={onClose} wide>
      <div className="profile-preview">
        <Avatar person={profile} />
        <h3>{profile.name}</h3>
        <p>@{profile.handle}</p>
        <strong>{profile.headline || "Add a Headline"}</strong>
        {profile.bio && <p>{profile.bio}</p>}
        <div className="tags">
          {profile.disciplines.map((v) => (
            <span key={v}>{v}</span>
          ))}
        </div>
        {!!profile.portfolio.length && (
          <>
            <h4>Work Samples</h4>
            {profile.portfolio
              .filter((w) => w.title)
              .map((w) => (
                <article key={w.id}>
                  <strong>{w.title}</strong>
                  <p>{w.description}</p>
                </article>
              ))}
          </>
        )}
      </div>
      {onPublish && (
        <p>
          {profile.visibility === "public"
            ? "Your profile will appear in People and be visible to anyone."
            : "Your profile will appear in People for signed-in members."}
        </p>
      )}
      <ErrorBox error={error} />
      {error?.fields && Object.keys(error.fields).length > 0 && onCorrect && (
        <button
          type="button"
          className="button subtle"
          onClick={() => onCorrect(Object.keys(error.fields!)[0])}
        >
          Edit Highlighted Fields
        </button>
      )}
      <div className="actions">
        <button
          type="button"
          className="button subtle"
          disabled={pending}
          onClick={onClose}
        >
          Continue Editing
        </button>
        {onPublish && (
          <button
            type="button"
            className="button"
            disabled={pending}
            onClick={onPublish}
          >
            {pending ? (
              <Pending label="Publishing…" />
            ) : error && !Object.keys(error.fields || {}).length ? (
              "Retry Publication"
            ) : (
              "Publish Profile"
            )}
          </button>
        )}
      </div>
    </Modal>
  );
}
export function AccountNavigation() {
  const { pathname } = useLocation();
  const links = [
    ["/workspace/settings", "Profile & Privacy"],
    ["/workspace/account", "Account & Sign-In"],
    ["/workspace/notifications/preferences", "Notification Preferences"],
    ["/workspace/billing", "Billing & Introductions"],
    ["/workspace/publishing", "Portfolio Publishing"],
  ];
  return (
    <details className="account-menu">
      <summary>Profile & Account</summary>
      <nav aria-label="Profile and Account">
        {links.map(([to, label]) => (
          <Link
            key={to}
            to={to}
            aria-current={pathname === to ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
    </details>
  );
}
export function Prerequisite({
  title,
  body,
  to,
  action,
}: {
  title: string;
  body: string;
  to: string;
  action: string;
}) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      <p>{body}</p>
      <Link className="button" to={to}>
        {action}
      </Link>
    </section>
  );
}
