import { useState } from "react";
import { DownloadSimple } from "@/components/icons";
import { useLocation } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { ErrorBox } from "./ui";
import { Turnstile } from "./Turnstile";
import { marketFileSize, marketLabel } from "./MarketplaceUI";
import { useTask } from "../app/state";
import { authenticationPath } from "../domain/application";
import { startPendingSave } from "../domain/pending-library-save";
import type { MarketProductDetail } from "../domain/marketplace";
import { marketplaceServices as market } from "../services/marketplace";

/** Free Coding Assistant Tools downloads for visitors without an account. The license in the
 * purchase panel applies, as it does for members. */
export function MarketFreeDownload({ detail, licenseId }: { detail: MarketProductDetail; licenseId: string }) {
  const offer = detail.freeDownload!,
    location = useLocation(),
    task = useTask();
  const [token, setToken] = useState<string | null>(null),
    [resetKey, setResetKey] = useState(0),
    [downloaded, setDownloaded] = useState(false),
    [accepted, setAccepted] = useState(false),
    [storageError, setStorageError] = useState(false);
  const download = (file: { id: string; name: string }) =>
    void task.run(async () => {
      if (!token) throw new Error("Complete the verification before downloading.");
      try {
        const result = await market.access(file.id, "download", false, false, token);
        if (new URL(result.url).origin === window.location.origin)
          throw new Error("This download was blocked for security reasons. Please try again later.");
        // The delivery origin answers with Content-Disposition: attachment, so the file saves in place.
        const anchor = document.createElement("a");
        anchor.href = result.url;
        anchor.rel = "noreferrer";
        anchor.download = file.name;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setDownloaded(true);
      } finally {
        // A Turnstile token works once, so every attempt needs a fresh check.
        setToken(null);
        setResetKey(value => value + 1);
      }
    });
  const createAccount = () => {
    const saved = startPendingSave({
      productId: detail.product.id,
      licenseId,
      acceptanceText: offer.acceptanceText,
      acceptedAt: new Date().toISOString()
    });
    setStorageError(!saved);
    return saved;
  };
  return (
    <section className="market-free-download" aria-labelledby="market-free-download-title">
      <h3 id="market-free-download-title">Get Free Download</h3>
      <p className="small muted">No account needed.</p>
      <Turnstile siteKey={offer.siteKey} action="free-download" resetKey={resetKey} onToken={setToken} />
      <ul className="market-free-files">
        {offer.files.map(file => (
          <li key={file.id}>
            <span>
              <strong>{file.name}</strong>
              <small>
                {[file.agent && marketLabel(file.agent), ...(file.windows || []).map(marketLabel), marketFileSize(file.size)]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
            <button className="button subtle" disabled={!token || task.pending} onClick={() => download(file)}>
              <DownloadSimple size={18} aria-hidden="true" />
              Download
            </button>
          </li>
        ))}
      </ul>
      <ErrorBox error={task.error} />
      {downloaded && (
        <div className="market-save-prompt" role="status">
          <p>Want to save this in your library? Create a free account now.</p>
          <label className="checkbox-label market-consent">
            <input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} />
            {offer.acceptanceText}
          </label>
          {accepted ? (
            <Link
              className="button"
              to={authenticationPath("/register", "foundry", location.pathname)}
              onClick={event => {
                if (!createAccount()) event.preventDefault();
              }}
            >
              Create a Free Account
            </Link>
          ) : (
            <button className="button" disabled>
              Create a Free Account
            </button>
          )}
          {storageError && (
            <p className="field-error" role="alert">
              This browser blocked saving your choice. Create an account, then add the product from this page.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
