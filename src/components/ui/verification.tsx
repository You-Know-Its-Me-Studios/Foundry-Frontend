import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Modal } from "./core";
import { ErrorBox } from "./errors";
import { Field } from "./field";
import { CodeInput, FactorField } from "./code-input";
import type { ServiceError } from "../../domain/models";

const CODE_LENGTH = 6;
const asError = (error: unknown) =>
  error instanceof Error ? error : new Error("Could not verify that code. Try again.");

export type VerificationProps = {
  title: string;
  description?: ReactNode;
  /** The code field: an emailed code, or an authenticator code (optionally allowing recovery codes). */
  kind?: "email" | "authenticator";
  /** Authenticator prompts that also accept a recovery code. */
  recovery?: boolean;
  /** Also ask for an authenticator (or recovery) code alongside an emailed code. */
  secondFactor?: boolean;
  verifyLabel?: string;
  cancelLabel?: string;
  /** Receives the code (and the second factor when asked for). Throw to show the error and clear
   * the code; a caller that reports errors itself passes `error` instead. */
  onVerify: (code: string, factor: string) => Promise<unknown>;
  onCancel?: () => void;
  onResend?: () => Promise<unknown>;
  /** Supplied when the caller already tracks the pending state and error of its action. */
  busy?: boolean;
  error?: Error | ServiceError | string;
};

/** The shared verification card: a short explanation, six code boxes, Verify, and optional
 * "Resend code" and "Use a recovery code". Used on its own on full-page prompts and inside
 * VerificationDialog everywhere else. */
export function VerificationCode({
  title,
  description,
  kind = "email",
  recovery = false,
  secondFactor = false,
  verifyLabel = "Verify",
  cancelLabel = "Cancel",
  onVerify,
  onCancel,
  onResend,
  busy,
  error,
  showTitle = true
}: VerificationProps & { showTitle?: boolean }) {
  const titleId = useId();
  const [code, setCode] = useState(""),
    [factor, setFactor] = useState(""),
    [pending, setPending] = useState(false),
    [failure, setFailure] = useState<Error>(),
    [resent, setResent] = useState("");
  const lock = useRef(false);
  const working = busy ?? pending;
  const shownError = error ?? failure;
  const submit = async () => {
    if (lock.current || working) return;
    lock.current = true;
    setPending(true);
    setFailure(undefined);
    setResent("");
    try {
      await onVerify(code.trim(), factor.trim());
    } catch (cause) {
      setFailure(asError(cause));
      // A rejected code is cleared and the first box takes focus again.
      setCode("");
      if (secondFactor) setFactor("");
    } finally {
      lock.current = false;
      setPending(false);
    }
  };
  // A caller that reports its own error clears the code the same way.
  useEffect(() => {
    if (!error) return;
    setCode("");
    if (secondFactor) setFactor("");
  }, [error, secondFactor]);
  /** Finishing the last digit submits; with a second factor, only once both six-digit codes are in. */
  const complete = () => {
    if (secondFactor && !(code.length === CODE_LENGTH && /^\d{6}$/.test(factor))) return;
    void submit();
  };
  const resend = async () => {
    if (!onResend || working) return;
    setFailure(undefined);
    setResent("");
    try {
      await onResend();
      setCode("");
      setResent("A new code is on its way.");
    } catch (cause) {
      setFailure(asError(cause));
    }
  };
  return (
    <form
      className="verification-code form-stack"
      aria-labelledby={showTitle ? titleId : undefined}
      onSubmit={event => {
        event.preventDefault();
        void submit();
      }}
    >
      {showTitle && <h2 id={titleId}>{title}</h2>}
      {description && <p className="verification-code-description">{description}</p>}
      {kind === "authenticator" ? (
        <FactorField
          value={code}
          onChange={setCode}
          recovery={recovery}
          disabled={working}
          onComplete={complete}
        />
      ) : (
        <Field label="Verification Code" labelHidden required>
          <CodeInput
            length={CODE_LENGTH}
            value={code}
            onChange={setCode}
            disabled={working}
            autoFocus
            onComplete={complete}
          />
        </Field>
      )}
      {secondFactor && (
        <FactorField
          value={factor}
          onChange={setFactor}
          disabled={working}
          onComplete={complete}
          refocusOnClear={false}
        />
      )}
      <ErrorBox error={shownError} />
      {resent && <p role="status">{resent}</p>}
      <div className="verification-code-actions">
        <button className="button" disabled={working}>
          {verifyLabel}
        </button>
        {onResend && (
          <button
            type="button"
            className="text-link"
            disabled={working}
            onClick={() => void resend()}
          >
            Resend Code
          </button>
        )}
        {onCancel && (
          <button type="button" className="button subtle" disabled={working} onClick={onCancel}>
            {cancelLabel}
          </button>
        )}
      </div>
    </form>
  );
}

/** VerificationCode in the site's dialog. Closing it cancels the verification. */
export function VerificationDialog(props: VerificationProps) {
  return (
    <Modal
      title={props.title}
      className="verification-dialog"
      portal
      dismissible={!props.busy}
      onClose={() => props.onCancel?.()}
    >
      <VerificationCode {...props} showTitle={false} />
    </Modal>
  );
}
