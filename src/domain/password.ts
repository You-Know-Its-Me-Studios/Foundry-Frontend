export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export const PASSWORD_REQUIREMENTS_MESSAGE =
  "Use at least 12 characters with uppercase and lowercase letters, a number, and a special character.";

export type PasswordRule = {
  id: string;
  label: string;
  met: boolean;
};

export function passwordRules(value: string): PasswordRule[] {
  return [
    { id: "length", label: "12+ characters", met: value.length >= PASSWORD_MIN_LENGTH },
    { id: "upper", label: "Uppercase letter", met: /[A-Z]/.test(value) },
    { id: "lower", label: "Lowercase letter", met: /[a-z]/.test(value) },
    { id: "number", label: "Number", met: /\d/.test(value) },
    { id: "special", label: "Special character", met: /[^A-Za-z0-9\s]/.test(value) }
  ];
}

export function isStrongPassword(value: string): boolean {
  return value.length <= PASSWORD_MAX_LENGTH && passwordRules(value).every(rule => rule.met);
}

export function passwordRequirementsError(value: string): string {
  if (!value) return "";
  if (value.length > PASSWORD_MAX_LENGTH) return "Keep your password to 128 characters or fewer.";
  return isStrongPassword(value) ? "" : PASSWORD_REQUIREMENTS_MESSAGE;
}
