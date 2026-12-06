import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Copy, DownloadSimple, ShareNetwork } from "@/components/icons";
import { Confirm, Modal } from "../components/ui";
import { Field } from "../components/ui/field";
import { ErrorBox } from "../components/ui/errors";
import { ServiceError } from "../domain/models";
import styles from "./BusinessCardSettings.module.css";

/** Hands out the card: a large QR code to scan, the link to copy, the device's share menu, and a
 * way to retire the link so earlier copies and printed QR codes stop working. */
export function SharePanel({
  link,
  name,
  onDownloadPng,
  onClose,
  onResetLink
}: {
  link: string;
  name: string;
  onDownloadPng?: () => Promise<void>;
  onClose: () => void;
  onResetLink: () => Promise<unknown>;
}) {
  const [qr, setQr] = useState<string>();
  const [qrError, setQrError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<Error>();
  const [confirmReset, setConfirmReset] = useState(false);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  useEffect(() => {
    let current = true;
    setQr(undefined);
    setQrError(false);
    QRCode.toString(link, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#1f2623", light: "#ffffff" } })
      .then(svg => current && setQr(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`))
      .catch(() => current && setQrError(true));
    return () => {
      current = false;
    };
  }, [link]);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    setError(undefined);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError(new ServiceError("PERMISSION", "Copying is unavailable here. Select the link above and copy it."));
    }
  };
  const share = async () => {
    setError(undefined);
    try {
      await navigator.share({ title: `${name} · Business Card`, url: link });
    } catch (reason) {
      // Closing the share menu is not a failure.
      if ((reason as DOMException)?.name !== "AbortError")
        setError(new ServiceError("PERMISSION", "Sharing is unavailable here. Copy the link instead."));
    }
  };
  if (confirmReset)
    return (
      <Confirm
        title="Reset Your Card Link?"
        body="Your current link and QR code will stop working."
        confirmLabel="Reset Link"
        onClose={() => setConfirmReset(false)}
        onConfirm={async () => {
          await onResetLink();
          setConfirmReset(false);
          setCopied(false);
        }}
      />
    );
  return (
    <Modal title="Share Your Business Card" onClose={onClose} className={styles.share}>
      <div className={styles.qr}>
        {qr ? (
          <img src={qr} alt="QR code that opens your business card" width={280} height={280} />
        ) : qrError ? (
          <p className="muted">The QR code could not be drawn. Share the link instead.</p>
        ) : (
          <span className={styles.qrPending} aria-hidden="true" />
        )}
      </div>
      <Field label="Card Link">
        <input type="text" readOnly value={link} onFocus={event => event.currentTarget.select()} />
      </Field>
      <ErrorBox error={error} />
      <div className={`actions ${styles.shareActions}`}>
        <button type="button" className="button" onClick={() => void copy()}>
          <Copy size={18} aria-hidden="true" />
          {copied ? "Link Copied" : "Copy Link"}
        </button>
        {canShare && (
          <button type="button" className="button subtle" onClick={() => void share()}>
            <ShareNetwork size={18} aria-hidden="true" />
            Share
          </button>
        )}
        {onDownloadPng && (
          <button type="button" className="button subtle" onClick={() => void onDownloadPng()}>
            <DownloadSimple size={18} aria-hidden="true" />
            PNG
          </button>
        )}
      </div>
      <span className="sr-only" role="status">
        {copied ? "Link copied." : ""}
      </span>
      <button type="button" className={`text-link ${styles.reset}`} onClick={() => setConfirmReset(true)}>
        Reset Link
      </button>
    </Modal>
  );
}
