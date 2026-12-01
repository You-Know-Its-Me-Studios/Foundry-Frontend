import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON
} from "@simplewebauthn/browser";

export type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON
};

/** Whether this browser can create and use passkeys at all. */
export const passkeysSupported = () =>
  typeof window !== "undefined" && typeof window.PublicKeyCredential === "function";

/** What went wrong in the browser's passkey prompt, in words for the person using it. The browser
 * reports a dismissed prompt, a timeout and "no passkey here" the same way, on purpose. */
function promptError(error: unknown, creating: boolean) {
  const name = error instanceof Error ? error.name : "";
  if (name === "InvalidStateError")
    return new Error("This device or password manager already has a passkey for your account.");
  if (name === "NotAllowedError" || name === "AbortError")
    return new Error(
      creating
        ? "No passkey was created. The request was canceled or timed out."
        : "Passkey sign-in was canceled or timed out."
    );
  if (name === "SecurityError") return new Error("Passkeys are not available at this address.");
  return new Error(
    creating
      ? "Your device could not create a passkey. Try again or use another device."
      : "Your device could not use a passkey. Try again or sign in another way."
  );
}

/** Asks the browser to create a passkey. The library loads only when a passkey is used. */
export async function createPasskey(
  optionsJSON: PublicKeyCredentialCreationOptionsJSON
): Promise<RegistrationResponseJSON> {
  const { startRegistration } = await import("@simplewebauthn/browser");
  try {
    return await startRegistration({ optionsJSON });
  } catch (error) {
    throw promptError(error, true);
  }
}

/** Asks the browser for a passkey this device holds for the site. */
export async function requestPasskey(
  optionsJSON: PublicKeyCredentialRequestOptionsJSON
): Promise<AuthenticationResponseJSON> {
  const { startAuthentication } = await import("@simplewebauthn/browser");
  try {
    return await startAuthentication({ optionsJSON });
  } catch (error) {
    throw promptError(error, false);
  }
}
