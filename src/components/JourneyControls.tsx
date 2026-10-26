import { Link } from "react-router-dom";
import type { Profile } from "../domain/models";
import { Field, Modal, Avatar } from "./ui";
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
}: {
  profile: Profile;
  onClose: () => void;
  onPublish?: () => void;
  pending?: boolean;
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
      <div className="actions">
        <button type="button" className="button subtle" onClick={onClose}>
          Continue Editing
        </button>
        {onPublish && (
          <button
            type="button"
            className="button"
            disabled={pending}
            onClick={onPublish}
          >
            Publish Profile
          </button>
        )}
      </div>
    </Modal>
  );
}
export function AccountNavigation() {
  return (
    <nav className="account-links" aria-label="Profile and Account">
      <Link to="/workspace/settings">Profile</Link>
      <Link to="/workspace/account">Account</Link>
      <Link to="/workspace/notifications/preferences">
        Notification Preferences
      </Link>
      <Link to="/workspace/billing">Billing & Introductions</Link>
      <Link to="/workspace/publishing">Portfolio Publishing</Link>
    </nav>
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
