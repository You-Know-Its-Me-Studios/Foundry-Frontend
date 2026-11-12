import { WarningCircle } from "@phosphor-icons/react";
import { PROFILE_FIELD_LABELS } from "../../domain/profile-publication";
import { uiLabel } from "../../domain/labels";
import type { ServiceError } from "../../domain/models";
import { Link } from "../ApplicationNavigation";

export function ErrorBox({
  error,
  hideFields = false,
  variant = "section",
  retry
}: {
  error?: ServiceError | Error | string;
  hideFields?: boolean;
  variant?: "inline" | "section" | "page";
  retry?: () => void;
}) {
  if (!error) return null;
  const fields =
    typeof error === "object" && "fields" in error
      ? (Object.entries(error.fields || {}) as [string, string][])
      : [];
  const message = typeof error === "string" ? error : error.message;
  const distinct = fields.filter(
    ([key, value], index) => fields.findIndex(([k, v]) => k === key && v === value) === index
  );
  return (
    <div className={`error-box error-box-${variant}`} role="alert">
      <WarningCircle size={22} />
      <div>
        {(hideFields || !distinct.some(([, value]) => value === message)) && (
          <strong>{message}</strong>
        )}
        {!hideFields && distinct.length > 0 && (
          <ul>
            {distinct.map(([key, value]) => (
              <li key={key} data-error-field={key}>
                <strong>{PROFILE_FIELD_LABELS[key] || uiLabel(key.replaceAll(".", " · "))}:</strong>{" "}
                {value}
              </li>
            ))}
          </ul>
        )}
        {typeof error === "object" && "code" in error && error.code === "MFA_REQUIRED" && (
          <p>
            <Link to="/sign-in/mfa">Complete Sign-In</Link>
          </p>
        )}
        {retry && (
          <button type="button" className="button subtle small" onClick={retry}>
            Retry
          </button>
        )}
      </div>
    </div>
  );
}
