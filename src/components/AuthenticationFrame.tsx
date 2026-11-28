import { useState, type ReactNode } from "react";
import { Eye, EyeSlash } from "@/components/icons";
import { Link } from "./ApplicationNavigation";
import { useApp } from "../app/state";
import { PageFrame } from "./PageFrame";
import { Field } from "./ui";
import { FamilyOwnershipLine } from "./FamilyAccountCues";
import { alloyPath, FOUNDRY_ORIGIN, playPath } from "../domain/origins";
import { usePlaySurface } from "../play/surface";
import { supportContactEmail } from "../content/legal-contact";
import "../auth.css";
import { RootFlag } from "../app/rootFlags";

export function AuthenticationFrame({ children }: { children: ReactNode }) {
  const { application } = useApp(),
    play = usePlaySurface(),
    alloy = application === "alloy",
    name = alloy ? "Alloy" : "Foundry";
  if (play)
    return (
      <section className="play-auth" aria-label="Play account">
        <div className="play-auth-body">{children}</div>
        <FamilyOwnershipLine manageHref={`${FOUNDRY_ORIGIN}/workspace/account`} />
        <nav className="play-auth-footer" aria-label="Account help">
          <a href={`${FOUNDRY_ORIGIN}/terms`}>Terms</a>
          <a href={`${FOUNDRY_ORIGIN}/privacy`}>Privacy</a>
          <Link to={playPath("/help")}>Help</Link>
          <a href={`mailto:${supportContactEmail}?subject=Play%20Account`}>Contact Support</a>
        </nav>
      </section>
    );
  if (!alloy)
    return (
      <PageFrame className="foundry-authentication">
        <section className="foundry-authentication-content" aria-label="Foundry Account">
          {children}
          <FamilyOwnershipLine manageHref="/workspace/account" />
          <nav className="foundry-authentication-footer" aria-label="Account Help">
            <Link to="/terms">Terms</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/help">Help</Link>
            <a href={`mailto:${supportContactEmail}?subject=Account%20Assistance`}>Contact Support</a>
          </nav>
        </section>
      </PageFrame>
    );
  return (
    <div
      data-application={application}
      className={`authentication-page authentication-${application}`}
    >
      {application === "alloy" && <RootFlag name="alloySurface" />}
      <div className="authentication-card">
        <section className="authentication-form-side" aria-label={`${name} Account`}>
          <Link
            className="authentication-brand"
            to={alloyPath("/alloy")}
            aria-label={`${name} Home`}
          >
            <img src="/media/alloy-mark.svg?v=copper" alt="" />
            <span>{name}</span>
          </Link>
          <div className="authentication-form-content">{children}</div>
          <FamilyOwnershipLine manageHref={`${FOUNDRY_ORIGIN}/workspace/account`} />
          <p className="authentication-footer">
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/help">Help</Link>
            <a href={`mailto:${supportContactEmail}?subject=Account%20Assistance`}>Contact Support</a>
          </p>
        </section>
      </div>
    </div>
  );
}

export function AuthenticationPassword({
  value,
  onChange,
  label = "Password",
  newPassword = false
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  newPassword?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <Field label={label} required hint={newPassword ? "At least 12 characters." : undefined}>
      <div className="authentication-password">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={event => onChange(event.target.value)}
          minLength={newPassword ? 12 : undefined}
          maxLength={128}
          autoComplete={newPassword ? "new-password" : "current-password"}
          required
        />
        <button
          type="button"
          className="icon-button"
          aria-label={visible ? "Hide Password" : "Show Password"}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeSlash size={19} /> : <Eye size={19} />}
        </button>
      </div>
    </Field>
  );
}
