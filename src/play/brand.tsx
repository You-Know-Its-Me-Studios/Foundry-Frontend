import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import "./brand.css";

/** "play" in heavy italic lime with speed lines trailing off the left. Drawn as strokes, so it
 * never waits on a font. The same drawing makes public/play's icons and share card. */
export function PlayWordmark({ className = "" }: { className?: string }) {
  return (
    <svg className={`play-wordmark ${className}`} viewBox="0 0 176 60" role="img" aria-label="Play" focusable="false">
      <g className="play-wordmark-lines" strokeLinecap="round">
        <path d="M6 22H38" strokeWidth="3.5" opacity=".55" />
        <path d="M14 31H42" strokeWidth="4" opacity=".8" />
        <path d="M2 40H36" strokeWidth="3.5" opacity=".55" />
      </g>
      <g className="play-wordmark-letters" transform="skewX(-12) translate(10 0)" fill="none" strokeWidth="10.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M58 18V56" />
        <path d="M58 30.5a11 12.5 0 1 0 22 0a11 12.5 0 1 0-22 0" />
        <path d="M92 5V43" />
        <path d="M104 30.5a10.5 12.5 0 1 0 21 0a10.5 12.5 0 1 0-21 0" />
        <path d="M125 18V43" />
        <path d="M136 18l11 24" />
        <path d="M159 18l-16 38" />
      </g>
    </svg>
  );
}

/** Play's broadcast signal: a dot with dotted arcs. Decoration only. */
export function SignalIcon({ className = "", pulse = false }: { className?: string; pulse?: boolean }) {
  const arc = (radius: number) => {
    const angle = (degrees: number) => (degrees * Math.PI) / 180;
    const x = (degrees: number) => (32 + radius * Math.cos(angle(degrees))).toFixed(2);
    const y = (degrees: number) => (34 - radius * Math.sin(angle(degrees))).toFixed(2);
    return `M${x(160)} ${y(160)}A${radius} ${radius} 0 0 1 ${x(20)} ${y(20)}`;
  };
  return (
    <svg className={`play-signal${pulse ? " is-pulsing" : ""} ${className}`} viewBox="0 0 64 40" aria-hidden="true" focusable="false">
      {[10, 18, 26].map((radius, index) => (
        <path key={radius} className={`play-signal-arc play-signal-arc-${index + 1}`} d={arc(radius)} fill="none" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.1 4.4" />
      ))}
      <circle className="play-signal-dot" cx="32" cy="34" r="3.2" />
    </svg>
  );
}

/** Play's loading state: the signal's arcs pulsing outward in sequence (still with reduced motion). */
export function PlayLoader({ label, page = false }: { label: string; page?: boolean }) {
  return (
    <div className={`play-loader${page ? " play-loader-page" : ""}`} role="status" aria-live="polite">
      <SignalIcon pulse />
      <span>{label}</span>
    </div>
  );
}

/** A section title in the channel's style: bold italic lavender, then a thin rule to the edge. */
export function SectionHead({ title, id, action, level = 2 }: { title: ReactNode; id?: string; action?: { to: string; label: string }; level?: 1 | 2 }) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <div className="play-section-head">
      <Heading id={id}>{title}</Heading>
      <span className="play-section-rule" aria-hidden="true" />
      {action && <Link to={action.to}>{action.label}</Link>}
    </div>
  );
}

/** Empty, error and missing states: the signal and Play's type, no panel. */
export function PlayEmpty({ title, children, action, role, heading = "h2" }: { title: string; children?: ReactNode; action?: ReactNode; role?: "alert" | "status"; heading?: "h1" | "h2" }) {
  const Heading = heading;
  return (
    <section className="play-empty" role={role}>
      <SignalIcon />
      <Heading>{title}</Heading>
      {children}
      {action}
    </section>
  );
}
