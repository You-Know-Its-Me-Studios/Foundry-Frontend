import { useCallback, useEffect, useState } from "react";
import { API_ROOT } from "../services/connection";
import { Badge, Field } from "./ui";

export interface PublicPortfolioExtras {
  hideFoundryBranding: boolean;
  ndaEnabled: boolean;
  ndaHint: string;
  ndaUnlocked: boolean;
  hireMeEnabled: boolean;
  hireMeHeadline: string;
  hireMeAvailability: string;
  hireMeMinBudget: string;
}

const DEFAULT_EXTRAS: PublicPortfolioExtras = {
  hideFoundryBranding: false,
  ndaEnabled: false,
  ndaHint: "",
  ndaUnlocked: true,
  hireMeEnabled: false,
  hireMeHeadline: "",
  hireMeAvailability: "",
  hireMeMinBudget: ""
};

function storageKey(portfolioId: string) {
  return `foundry:nda-unlock:${portfolioId}`;
}

function readStoredToken(portfolioId: string) {
  try {
    return sessionStorage.getItem(storageKey(portfolioId)) || "";
  } catch {
    return "";
  }
}

function writeStoredToken(portfolioId: string, token: string) {
  try {
    sessionStorage.setItem(storageKey(portfolioId), token);
  } catch {
    /* ignore storage unavailability */
  }
}

export function usePublicPortfolioExtras(portfolioId?: string) {
  const [extras, setExtras] = useState<PublicPortfolioExtras>(DEFAULT_EXTRAS);
  const [loaded, setLoaded] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState("");

  useEffect(() => {
    if (!portfolioId) {
      setExtras(DEFAULT_EXTRAS);
      setLoaded(true);
      return;
    }
    const controller = new AbortController();
    const token = readStoredToken(portfolioId);
    setLoaded(false);
    setUnlockError("");
    fetch(`${API_ROOT}/public/portfolios/${encodeURIComponent(portfolioId)}/extras`, {
      method: "GET",
      headers: token ? { "X-Portfolio-Unlock": token } : undefined,
      signal: controller.signal
    })
      .then(async response => {
        if (!response.ok) return DEFAULT_EXTRAS;
        return (await response.json()) as PublicPortfolioExtras;
      })
      .then(data => {
        if (!controller.signal.aborted) {
          setExtras({ ...DEFAULT_EXTRAS, ...data });
          setLoaded(true);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setExtras(DEFAULT_EXTRAS);
          setLoaded(true);
        }
      });
    return () => controller.abort();
  }, [portfolioId]);

  const unlock = useCallback(
    async (passcode: string) => {
      if (!portfolioId || !passcode.trim()) return;
      setUnlocking(true);
      setUnlockError("");
      try {
        const response = await fetch(
          `${API_ROOT}/public/portfolios/${encodeURIComponent(portfolioId)}/unlock`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ passcode: passcode.trim() })
          }
        );
        const body = (await response.json().catch(() => ({}))) as {
          unlocked?: boolean;
          unlockToken?: string;
          error?: { message?: string };
        };
        if (!response.ok || !body.unlocked || !body.unlockToken) {
          setUnlockError(body.error?.message || "Incorrect NDA passcode. Please try again.");
          return;
        }
        writeStoredToken(portfolioId, body.unlockToken);
        setExtras(prev => ({ ...prev, ndaUnlocked: true }));
      } catch {
        setUnlockError("Could not verify the passcode. Check your connection and try again.");
      } finally {
        setUnlocking(false);
      }
    },
    [portfolioId]
  );

  return { extras, loaded, unlock, unlocking, unlockError };
}

export function PortfolioNdaGate({
  hint,
  onUnlock,
  pending,
  error
}: {
  hint: string;
  onUnlock: (passcode: string) => Promise<void>;
  pending: boolean;
  error: string;
}) {
  const [passcode, setPasscode] = useState("");
  return (
    <section className="portfolio-nda-gate" aria-label="NDA Protected Portfolio">
      <Badge>NDA Protected</Badge>
      <h2>Enter Passcode to View Selected Work</h2>
      <p className="muted">
        {hint || "This portfolio contains confidential work samples protected by an NDA passcode."}
      </p>
      <form
        className="portfolio-nda-form"
        onSubmit={event => {
          event.preventDefault();
          void onUnlock(passcode);
        }}
      >
        <Field label="Passcode" required>
          <input
            type="password"
            value={passcode}
            onChange={event => setPasscode(event.target.value)}
            placeholder="Enter passcode"
            autoComplete="off"
            required
            disabled={pending}
          />
        </Field>
        <button className="button" type="submit" disabled={pending || !passcode.trim()}>
          {pending ? "Verifying…" : "Unlock Portfolio"}
        </button>
      </form>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export function PortfolioHireMeSection({
  portfolioId,
  headline,
  availability,
  minBudget
}: {
  portfolioId: string;
  headline: string;
  availability: string;
  minBudget: string;
}) {
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [company, setCompany] = useState("");
  const [budget, setBudget] = useState("");
  const [timeline, setTimeline] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch(
        `${API_ROOT}/public/portfolios/${encodeURIComponent(portfolioId)}/lead`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            senderName: senderName.trim(),
            senderEmail: senderEmail.trim(),
            company: company.trim(),
            budget: budget.trim(),
            timeline: timeline.trim(),
            message: message.trim()
          })
        }
      );
      const body = (await response.json().catch(() => ({}))) as {
        submitted?: boolean;
        error?: { message?: string };
      };
      if (!response.ok || !body.submitted) {
        setError(body.error?.message || "Could not send inquiry. Check all fields and try again.");
        return;
      }
      setSubmitted(true);
      setSenderName("");
      setSenderEmail("");
      setCompany("");
      setBudget("");
      setTimeline("");
      setMessage("");
    } catch {
      setError("Could not send inquiry. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="portfolio-hire-me" aria-label="Hire Me Inquiry">
      <div className="portfolio-hire-me-head">
        <div>
          <h2>{headline || "Available for select work"}</h2>
          <p className="muted">Send a project inquiry directly to the creator.</p>
        </div>
        {(availability || minBudget) && (
          <div className="portfolio-hire-me-meta">
            {availability && <Badge>{availability}</Badge>}
            {minBudget && <Badge>Min budget: {minBudget}</Badge>}
          </div>
        )}
      </div>

      {submitted ? (
        <div className="info-box" role="status">
          <p>
            <strong>Inquiry sent.</strong> Your message has been delivered to the portfolio owner.
          </p>
          <button type="button" className="button subtle small" onClick={() => setSubmitted(false)}>
            Send Another Inquiry
          </button>
        </div>
      ) : (
        <form className="form-stack" onSubmit={event => void submit(event)}>
          <div className="portfolio-hire-me-grid">
            <Field label="Your Name" required>
              <input
                value={senderName}
                onChange={event => setSenderName(event.target.value)}
                required
                minLength={2}
                maxLength={120}
                disabled={pending}
                placeholder="Jordan Lee"
              />
            </Field>
            <Field label="Email" required>
              <input
                type="email"
                value={senderEmail}
                onChange={event => setSenderEmail(event.target.value)}
                required
                maxLength={200}
                disabled={pending}
                placeholder="jordan@studio.com"
              />
            </Field>
            <Field label="Company or Team">
              <input
                value={company}
                onChange={event => setCompany(event.target.value)}
                maxLength={120}
                disabled={pending}
                placeholder="Optional"
              />
            </Field>
            <Field label="Estimated Budget">
              <input
                value={budget}
                onChange={event => setBudget(event.target.value)}
                maxLength={80}
                disabled={pending}
                placeholder={minBudget ? `e.g. ${minBudget}` : "e.g. $5,000 - $10,000"}
              />
            </Field>
          </div>
          <Field label="Timeline">
            <input
              value={timeline}
              onChange={event => setTimeline(event.target.value)}
              maxLength={80}
              disabled={pending}
              placeholder="e.g. Starting next month, 4-6 weeks"
            />
          </Field>
          <Field label="Project Details" required>
            <textarea
              rows={4}
              value={message}
              onChange={event => setMessage(event.target.value)}
              required
              minLength={10}
              maxLength={3000}
              disabled={pending}
              placeholder="Share scope, goals, and anything helpful to get started."
            />
          </Field>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button className="button" type="submit" disabled={pending}>
              {pending ? "Sending…" : "Send Inquiry"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
