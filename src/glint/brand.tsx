import { useEffect, type ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { FoundryMark } from "../components/FoundryBrand";
import { PageLoader, SectionLoader } from "../components/loading/Loaders";
import { foundryUrl } from "../domain/origins";
import "./brand.css";

/** Standalone Glint emblem: uses Foundry's unified split-blade F mark. */
export function GlintMark({ className = "", decorative = true }: { className?: string; decorative?: boolean }) {
  return (
    <FoundryMark
      className={className ? `glint-mark ${className}` : "glint-mark"}
      decorative={decorative}
    />
  );
}

/** Full Glint horizontal lockup: unified Foundry split-blade F + condensed Glint wordmark. */
export function GlintWordmark({ className = "", decorative = false }: { className?: string; decorative?: boolean }) {
  return (
    <span
      className={className ? `glint-wordmark ${className}` : "glint-wordmark"}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Glint on Foundry"}
      aria-hidden={decorative ? true : undefined}
    >
      <FoundryMark className="glint-wordmark-icon" decorative />
      <span className="glint-wordmark-label">Glint</span>
    </span>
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
