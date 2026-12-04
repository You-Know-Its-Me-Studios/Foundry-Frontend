import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Eye, EyeSlash } from "@/components/icons";
import { Link } from "./ApplicationNavigation";
import { useApp } from "../app/state";
import { PageFrame } from "./PageFrame";
import { Field } from "./ui/field";
import { FamilyOwnershipLine } from "./FamilyAccountCues";
import { alloyPath, FOUNDRY_ORIGIN, playPath } from "../domain/origins";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_REQUIREMENTS_MESSAGE,
  passwordRequirementsError,
  passwordRules
} from "../domain/password";
import { usePlaySurface } from "../play/surface";
import { AlloyWordmark } from "../alloy/AlloyBrand";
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
      <section className="play-auth" aria-label="Glint account">
        <div className="play-auth-body">{children}</div>
        <FamilyOwnershipLine manageHref={`${FOUNDRY_ORIGIN}/workspace/account`} />
        <nav className="play-auth-footer" aria-label="Account help">
          <a href={`${FOUNDRY_ORIGIN}/terms`}>Terms</a>
          <a href={`${FOUNDRY_ORIGIN}/privacy`}>Privacy</a>
          <Link to={playPath("/help")}>Help</Link>
          <a href={`mailto:${supportContactEmail}?subject=Glint%20Account`}>Contact Support</a>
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
            <AlloyWordmark decorative />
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
  const inputRef = useRef<HTMLInputElement>(null);
  const rules = newPassword ? passwordRules(value) : [];
  useEffect(() => {
    if (!inputRef.current) return;
    inputRef.current.setCustomValidity(newPassword ? passwordRequirementsError(value) : "");
  }, [newPassword, value]);
  return (
    <Field label={label} required hint={newPassword ? PASSWORD_REQUIREMENTS_MESSAGE : undefined}>
      <div className="authentication-password">
        <input
          ref={inputRef}
          type={visible ? "text" : "password"}
          value={value}
          onChange={event => onChange(event.target.value)}
          minLength={newPassword ? PASSWORD_MIN_LENGTH : undefined}
          maxLength={PASSWORD_MAX_LENGTH}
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
      {newPassword && (
        <ul className="authentication-password-rules" aria-label="Password requirements">
          {rules.map(rule => (
            <li key={rule.id} data-met={rule.met}>
              <Check size={13} weight="bold" aria-hidden="true" />
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>
      )}
    </Field>
  );
}
