import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CaretDown, Check } from "@phosphor-icons/react";
import { usePerson } from "../app/state";
import { ErrorBox } from "../components/ui";
import { isLocalMockMode } from "../services/api";
import { setupLink, useOnboarding } from "./state";

export function GetStarted() {
  const person = usePerson(), setup = useOnboarding(), location = useLocation();
  const [open, setOpen] = useState(false), id = useId();
  const root = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null), panel = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      if (!panel.current || !trigger.current) return;
      const box = trigger.current.getBoundingClientRect(), viewport = window.visualViewport;
      const left = (viewport?.offsetLeft || 0) + 16, top = (viewport?.offsetTop || 0) + 16;
      const width = Math.min(330, (viewport?.width || window.innerWidth) - 32);
      panel.current.style.width = `${width}px`;
      panel.current.style.left = `${Math.max(left, Math.min(box.right - width, left + (viewport?.width || window.innerWidth) - 32 - width))}px`;
      panel.current.style.top = `${Math.max(top, box.bottom + 8)}px`;
      panel.current.style.maxHeight = `${Math.max(0, (viewport?.height || window.innerHeight) + top - 16 - box.bottom - 24)}px`;
    };
    place();
    window.addEventListener("resize", place); window.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); window.visualViewport?.removeEventListener("resize", place); };
  }, [open]);
  useEffect(() => { setOpen(false); }, [location.key]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", outside); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);
  if (!person || isLocalMockMode || setup.data?.complete) return null;
  return <div className="setup-menu" ref={root} onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false); }}>
    <button className="text-link setup-toggle" ref={trigger} aria-expanded={open} aria-controls={id} onClick={() => { setOpen(!open); if (!open) void setup.refresh({ background: true, reportError: true }); }}>
      Get Started <CaretDown size={16} aria-hidden="true" />
    </button>
    {open && <section ref={panel} id={id} className="setup-popover" aria-label="Your Setup">
      <h2>Your Setup</h2>
      <ErrorBox error={setup.error} />
      {setup.error && <button className="text-link" onClick={() => void setup.refresh()}>Retry</button>}
      {setup.loading && !setup.data && <p role="status">Loading Setup…</p>}
      {setup.data && <ul className="setup-checklist compact">{setup.data.steps.filter(step => !step.complete && !step.optional).map(step => <li key={step.id}>
        <Link to={setupLink(step.href)}><span className="setup-check" aria-hidden="true" />{step.label}</Link>
      </li>)}</ul>}
      <Link className="text-link" to="/workspace/goals">Goals & Setup</Link>
    </section>}
  </div>;
}
export function SetupReturn() {
  const location = useLocation(), person = usePerson();
  const family = /^\/(projects\/new|projects\/[^/]+\/edit|manage\/)/.test(location.pathname) ? "project"
    : /^\/workspace\/(storefront|marketplace\/products\/)/.test(location.pathname) ? "storefront"
    : /^\/workspace\/courses(?:\/|$)/.test(location.pathname) ? "course"
    : /^\/workspace\/(settings|account|security|notifications\/preferences)\/?$/.test(location.pathname) || /^\/(verify-email|sign-in\/mfa)/.test(location.pathname) ? "account" : undefined;
  const [active, setActive] = useState<string>();
  const memory = useRef<{ profileId: string; family?: string } | undefined>(undefined);
  useEffect(() => {
    if (!person) { memory.current = undefined; setActive(undefined); return; }
    const key = `foundry:setup-return:${person.id}`;
    let saved: string | null = null;
    try { saved = sessionStorage.getItem(key); } catch { /* The URL and in-memory state still support this visit if storage is unavailable. */ }
    const next = family && (new URLSearchParams(location.search).get("setup") === "1" || saved === family || (memory.current?.profileId === person.id && memory.current.family === family)) ? family : undefined;
    memory.current = { profileId: person.id, family: next };
    setActive(next);
    try { if (next) sessionStorage.setItem(key, next); else sessionStorage.removeItem(key); } catch { /* No setup text or permissions depend on this optional navigation hint. */ }
  }, [person?.id, family, location.key]);
  if (!active || active !== family || memory.current?.profileId !== person?.id) return null;
  return <div className="setup-return"><Link className="text-link" to="/workspace/goals">Back to Setup</Link></div>;
}
export function SetupChecklist() {
  const { data } = useOnboarding();
  if (!data) return null;
  return <ul className="setup-checklist">{data.steps.map(step => <li key={step.id}>
    <span className="setup-check" aria-label={step.complete ? "Complete" : "Incomplete"}>{step.complete && <Check size={16} />}</span>
    <div><Link to={setupLink(step.href)}>{step.label}</Link>{step.optional && <span className="small muted"> · Optional</span>}
      {step.detail && !step.complete && <p className="small muted">{step.detail}</p>}
    </div>
  </li>)}</ul>;
}
