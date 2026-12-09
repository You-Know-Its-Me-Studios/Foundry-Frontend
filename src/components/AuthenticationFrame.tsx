import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Eye, EyeSlash } from "@/components/icons";
import { Link } from "./ApplicationNavigation";
import { useApp } from "../app/state";
import { PageFrame } from "./PageFrame";
import { Field } from "./ui/field";
import { FamilyOwnershipLine } from "./FamilyAccountCues";
import { alloyPath, FOUNDRY_ORIGIN, glintPath } from "../domain/origins";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  passwordRequirementsError,
  passwordRules
} from "../domain/password";
import { useGlintSurface } from "../glint/surface";
import { AlloyWordmark } from "../alloy/AlloyBrand";
import { supportContactEmail } from "../content/legal-contact";
import "../auth.css";
import { RootFlag } from "../app/rootFlags";

/** Sign-in, registration, verification and recovery: one 400px column for every app, under the
 * family bar. Each app keeps its own help links and account destination; Alloy keeps its wordmark
 * as the way back to Alloy's home. */
export function AuthenticationFrame({ children }: { children: ReactNode }) {
  const { application, account } = useApp(),
    glint = useGlintSurface(),
    app = glint ? "glint" : application === "alloy" ? "alloy" : "foundry",
    name = app === "glint" ? "Glint" : app === "alloy" ? "Alloy" : "Foundry";
  const sheet = (
    <section
      className={`authentication-sheet authentication-${app}`}
      data-application={app === "alloy" ? application : undefined}
      aria-label={`${name} Account`}
    >
      {app === "alloy" && <RootFlag name="alloySurface" />}
      {app === "alloy" && (
        <Link className="authentication-brand" to={alloyPath("/alloy")} aria-label="Alloy Home">
          <AlloyWordmark decorative />
        </Link>
      )}
      <div className="authentication-content">{children}</div>
      {account ? (
        <FamilyOwnershipLine
          manageHref={app === "foundry" ? "/workspace/account" : `${FOUNDRY_ORIGIN}/workspace/account`}
        />
      ) : (
        <div className="family-ownership-line">
          <span>One account across Foundry, Alloy, Glint &amp; Amity AI · A product of You Know Its Me Studios</span>
        </div>
      )}
      <nav className="authentication-footer" aria-label="Account Help">
        {app === "glint" ? (
          <>
            <a href={`${FOUNDRY_ORIGIN}/terms`}>Terms</a>
            <a href={`${FOUNDRY_ORIGIN}/privacy`}>Privacy</a>
            <Link to={glintPath("/help")}>Help</Link>
            <a href={`mailto:${supportContactEmail}?subject=Glint%20Account`}>Contact Support</a>
          </>
        ) : (
          <>
            <Link to="/terms">Terms</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/help">Help</Link>
            <a href={`mailto:${supportContactEmail}?subject=Account%20Assistance`}>Contact Support</a>
          </>
        )}
      </nav>
    </section>
  );
  return app === "foundry" ? <PageFrame className="foundry-authentication">{sheet}</PageFrame> : sheet;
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
    <Field label={label} required>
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
              {rule.met ? (
                <Check size={13} weight="bold" aria-hidden="true" />
              ) : (
                <span className="authentication-password-dot" aria-hidden="true" />
              )}
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>
      )}
    </Field>
  );
}
