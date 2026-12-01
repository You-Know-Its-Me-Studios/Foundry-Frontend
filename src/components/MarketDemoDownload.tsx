import { useState } from "react";
import { DownloadSimple } from "@/components/icons";
import { useLocation } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { ErrorBox } from "./ui";
import { Turnstile } from "./Turnstile";
import { marketFileSize } from "./MarketplaceUI";
import { usePerson, useTask } from "../app/state";
import { authenticationPath } from "../domain/application";
import type { MarketProductDetail } from "../domain/marketplace";
import { marketplaceServices as market } from "../services/marketplace";

/** A product's downloadable demo: no purchase needed. A signed-out visitor passes the same
 * Turnstile check as a free no-account download; with several platforms they pick one. */
export function MarketDemoDownload({ detail }: { detail: MarketProductDetail }) {
  const offer = detail.demoDownload!,
    person = usePerson(),
    location = useLocation(),
    task = useTask();
  const [fileId, setFileId] = useState(offer.files[0]?.id || ""),
    [token, setToken] = useState<string | null>(null),
    [resetKey, setResetKey] = useState(0);
  const file = offer.files.find(item => item.id === fileId) || offer.files[0];
  const needsCheck = !person;
  const download = () =>
    void task.run(async () => {
      if (!file) return;
      if (needsCheck && !token) throw new Error("Complete the verification before downloading.");
      try {
        const result = await market.access(file.id, "demo", false, false, needsCheck ? token! : undefined);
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
      } finally {
        // A Turnstile token works once, so every attempt needs a fresh check.
        if (needsCheck) {
          setToken(null);
          setResetKey(value => value + 1);
        }
      }
    });
  return (
    <section className="market-free-download market-demo-download" aria-labelledby="market-demo-download-title">
      <h3 id="market-demo-download-title">Download Demo</h3>
      <p className="small muted">Free to try. No purchase needed.</p>
      {offer.files.length > 1 && (
        <fieldset className="market-demo-platforms">
          <legend>Platform</legend>
          {offer.files.map(item => (
            <label key={item.id} className="checkbox-label">
              <input type="radio" name="market-demo-platform" checked={item.id === file?.id} onChange={() => setFileId(item.id)} />
              {item.platform || item.name} <small className="muted">{marketFileSize(item.size)}</small>
            </label>
          ))}
        </fieldset>
      )}
      {needsCheck && offer.siteKey && <Turnstile siteKey={offer.siteKey} action="free-download" resetKey={resetKey} onToken={setToken} />}
      {needsCheck && !offer.siteKey ? (
        <Link className="button subtle" to={authenticationPath("/sign-in", "foundry", location.pathname + location.search)}>
          Sign In to Download the Demo
        </Link>
      ) : (
        <button className="button subtle" disabled={(needsCheck && !token) || task.pending || !file} onClick={download}>
          <DownloadSimple size={18} aria-hidden="true" />
          Download Demo{offer.files.length === 1 && file?.platform ? ` for ${file.platform}` : ""}
        </button>
      )}
      <ErrorBox error={task.error} />
    </section>
  );
}
