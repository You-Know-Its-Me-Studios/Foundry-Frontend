import { useEffect, useId, type ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { PageLoader, SectionLoader } from "../components/loading/Loaders";
import { foundryUrl } from "../domain/origins";
import "./brand.css";

function GlintEmblemPaths({ uid }: { uid: string }) {
  const starId = `glint-star-${uid}`;
  return (
    <>
      <defs>
        <linearGradient id={starId} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop className="glint-star-stop-1" offset="0%" />
          <stop className="glint-star-stop-2" offset="55%" />
          <stop className="glint-star-stop-3" offset="100%" />
        </linearGradient>
      </defs>
      <g>
        <path
          className="glint-star-outer"
          fill={`url(#${starId})`}
          d="M56 6 C60 35 77 52 106 56 C77 60 60 77 56 106 C52 77 35 60 6 56 C35 52 52 35 56 6 Z"
        />
        <path
          className="glint-star-core"
          d="M56 32 C58 45 67 54 80 56 C67 58 58 67 56 80 C54 67 45 58 32 56 C45 54 54 45 56 32 Z"
        />
      </g>
    </>
  );
}

/** Standalone Glint emblem: Luminous Glass four-point electric lime-emerald arcade spark. */
export function GlintMark({ className = "", decorative = true }: { className?: string; decorative?: boolean }) {
  const uid = useId();
  return (
    <svg
      className={className ? `glint-mark ${className}` : "glint-mark"}
      viewBox="0 0 112 112"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Glint"}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
    >
      <GlintEmblemPaths uid={uid} />
    </svg>
  );
}

/** Full Glint horizontal lockup: Luminous Glass spark emblem + geometric GLINT wordmark. */
export function GlintWordmark({ className = "", decorative = false }: { className?: string; decorative?: boolean }) {
  const uid = useId();
  return (
    <svg
      className={className ? `glint-wordmark ${className}` : "glint-wordmark"}
      viewBox="0 0 366 112"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Glint"}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
    >
      <GlintEmblemPaths uid={uid} />
      <g className="glint-wordmark-letters">
        <path d="M135.00 29.00L166.00 29.00L175.00 38.00L175.00 44.00L163.60 44.00L163.60 41.20L160.40 39.40L140.60 39.40L137.40 42.60L137.40 69.40L140.60 72.60L160.40 72.60L163.60 69.40L163.60 61.50L151.50 61.50L151.50 51.50L175.00 51.50L175.00 74.00L166.00 83.00L135.00 83.00L126.00 74.00L126.00 38.00Z" />
        <path d="M185.00 29.00L196.40 29.00L196.40 72.60L223.00 72.60L223.00 83.00L185.00 83.00Z" />
        <path d="M233.00 39.50L244.40 29.00L244.40 83.00L233.00 83.00Z" />
        <path d="M256.50 29.00L268.20 29.00L293.10 66.00L293.10 29.00L304.50 29.00L304.50 83.00L292.80 83.00L267.90 46.00L267.90 83.00L256.50 83.00Z" />
        <path d="M313.50 29.00L360.50 29.00L360.50 39.40L342.70 39.40L342.70 83.00L331.30 83.00L331.30 39.40L313.50 39.40Z" />
      </g>
    </svg>
  );
}

/** Glint broadcast signal: static dot and dotted arcs (never loops idle animations). */
export function SignalIcon({ className = "", pulse = false }: { className?: string; pulse?: boolean }) {
  const arc = (radius: number) => {
    const angle = (degrees: number) => (degrees * Math.PI) / 180;
    const x = (degrees: number) => (32 + radius * Math.cos(angle(degrees))).toFixed(2);
    const y = (degrees: number) => (34 - radius * Math.sin(angle(degrees))).toFixed(2);
    return `M${x(160)} ${y(160)}A${radius} ${radius} 0 0 1 ${x(20)} ${y(20)}`;
  };
  return (
    <svg className={`glint-signal${pulse ? " is-pulsing" : ""} ${className}`} viewBox="0 0 64 40" aria-hidden="true" focusable="false">
      {[10, 18, 26].map((radius, index) => (
        <path
          key={radius}
          className={`glint-signal-arc glint-signal-arc-${index + 1}`}
          d={arc(radius)}
          fill="none"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="0.1 4.4"
        />
      ))}
      <circle className="glint-signal-dot" cx="32" cy="34" r="3.2" />
    </svg>
  );
}

/** Loading indicator for Glint and Glint Studio. */
/** Glint's loading state: the platform's shared page and section loaders. */
export function GlintLoader({ label, page = false }: { label: string; page?: boolean }) {
  return page ? <PageLoader label={label} /> : <SectionLoader label={label} />;
}

/** A shelf or section heading: the title, a rule, and a named link to the rest. */
export function SectionHead({
  title,
  id,
  action,
  level = 2,
}: {
  title: ReactNode;
  id?: string;
  action?: { to: string; label: string; ariaLabel?: string };
  level?: 1 | 2;
}) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <div className="glint-section-head">
      <Heading id={id}>{title}</Heading>
      <span className="glint-section-rule" aria-hidden="true" />
      {action && (
        <Link className="glint-section-more" to={action.to} aria-label={action.ariaLabel}>
          {action.label}
        </Link>
      )}
    </div>
  );
}

/** Empty, error and missing states rendered on a clean panel surface. */
export function GlintEmpty({
  title,
  children,
  action,
  role,
  heading = "h2",
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  role?: "alert" | "status";
  heading?: "h1" | "h2";
}) {
  const Heading = heading;
  return (
    <section className="glint-empty" role={role}>
      <SignalIcon />
      <Heading>{title}</Heading>
      {children}
      {action}
    </section>
  );
}

/** Redirects a retired Glint route to its Foundry destination (cross-origin on Glint's host, client-side locally). */
export function FoundryRedirect({ to }: { to: string }) {
  const destination = foundryUrl(to);
  const isExternal = /^https?:\/\//.test(destination);
  useEffect(() => {
    if (isExternal) {
      window.location.replace(destination);
    }
  }, [destination, isExternal]);
  if (!isExternal) {
    return <Navigate to={destination} replace />;
  }
  return <GlintLoader label="Redirecting to Foundry Tester Suite…" />;
}
