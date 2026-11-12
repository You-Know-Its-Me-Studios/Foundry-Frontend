import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePerson } from "../app/state";
import { dollars } from "../components/ExpansionUI";
import { tool } from "../components/MembershipTools";

type Style = "standard" | "trend" | "progress" | "comparison";
type PreferenceResponse = { styles: Record<string, Style> };
type CardContext = {
  styles: Record<string, Style>;
  saving: string | null;
  setStyle: (id: string, style: Style | "default") => Promise<void>;
};
const Preferences = createContext<CardContext | null>(null);

export function MetricCardProvider({ children }: { children: ReactNode }) {
  const person = usePerson();
  const [styles, setStyles] = useState<Record<string, Style>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState("");
  const touched = useRef(new Set<string>());
  const account = useRef(person?.id);

  useEffect(() => {
    let active = true;
    account.current = person?.id;
    touched.current.clear();
    setStyles({});
    setSaving(null);
    setError("");
    if (person?.id) void tool<PreferenceResponse>("/custom-reports/card-preferences").then(result => {
      if (!active) return;
      setStyles(current => {
        const merged = { ...result.styles };
        for (const id of touched.current) {
          if (current[id]) merged[id] = current[id];
          else delete merged[id];
        }
        return merged;
      });
    }).catch(cause => {
      if (active) setError(cause instanceof Error ? cause.message : "Metric preferences could not be loaded.");
    });
    return () => { active = false; };
  }, [person?.id]);

  const setStyle = async (id: string, style: Style | "default") => {
    if (saving || !account.current) return;
    const accountId = account.current;
    const previous = styles[id];
    touched.current.add(id);
    setError("");
    setSaving(id);
    setStyles(current => {
      const next = { ...current };
      if (style === "default") delete next[id];
      else next[id] = style;
      return next;
    });
    try {
      const result = await tool<PreferenceResponse>("/custom-reports/card-preferences", "PATCH", { cardId: id, style });
      if (account.current !== accountId) return;
      setStyles(current => {
        const next = { ...current };
        if (result.styles[id]) next[id] = result.styles[id];
        else delete next[id];
        return next;
      });
    } catch (cause) {
      if (account.current !== accountId) return;
      setStyles(current => {
        const next = { ...current };
        if (previous) next[id] = previous;
        else delete next[id];
        return next;
      });
      setError(cause instanceof Error ? cause.message : "Metric preference could not be saved.");
    } finally {
      if (account.current === accountId) setSaving(null);
    }
  };

  return <Preferences.Provider value={{ styles, saving, setStyle }}>
    {error && <p className="creator-analytics-preference-error" role="alert">{error} <button type="button" onClick={() => setError("")} aria-label="Dismiss metric preference error">×</button></p>}
    {children}
  </Preferences.Provider>;
}

function StyleIcon({ style }: { style: Style }) {
  if (style === "trend") return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 15 7 10l4 2 6-8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  if (style === "progress") return <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="7" width="16" height="6" rx="3" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M3 10h9" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg>;
  if (style === "comparison") return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 15V8m6 7V4m6 11v-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
  return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 13h14M3 16h8" fill="none" stroke="currentColor" strokeWidth="1.5" /><circle cx="7" cy="7" r="3" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>;
}

function Sparkline({ values, format }: { values: number[]; format: (value: number) => string }) {
  const min = Math.min(...values), max = Math.max(...values), spread = max - min;
  const points = values.map((value, index) => `${3 + index * 94 / (values.length - 1)},${spread ? 25 - (value - min) * 19 / spread : 15}`).join(" ");
  return <svg className="creator-metric-sparkline" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label={`Recorded trend from ${format(values[0])} to ${format(values[values.length - 1])}`}><title>{values.map(format).join(" → ")}</title><polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function MetricCard({ id, label, current, previous, currency = false, trend, progress }: {
  id: string;
  label: string;
  current: number | null | undefined;
  previous?: number | null;
  currency?: boolean;
  trend?: (number | null)[];
  progress?: { numerator: number; denominator: number; label: string };
}) {
  const context = useContext(Preferences);
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitemradio"]')?.focus();
    const outside = (event: PointerEvent) => { if (menu.current && !menu.current.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const hasTrend = !!trend && trend.length >= 2 && trend.every(value => value !== null && Number.isFinite(value));
  const hasProgress = !!progress && progress.denominator > 0 && progress.numerator >= 0 && progress.numerator <= progress.denominator;
  const hasComparison = current !== null && current !== undefined && previous !== null && previous !== undefined;
  const available: Style[] = ["standard", ...(hasTrend ? ["trend" as const] : []), ...(hasProgress ? ["progress" as const] : []), ...(hasComparison ? ["comparison" as const] : [])];
  const requested = context?.styles[id] || "standard";
  const style = available.includes(requested) ? requested : "standard";
  const show = (value: number | null | undefined) => value === null || value === undefined ? "Unavailable" : currency ? dollars(value) : value.toLocaleString();
  const delta = hasComparison ? current! - previous! : null;
  const deltaText = delta === null ? null : `${delta > 0 ? "+" : ""}${show(delta)} vs previous period`;
  const percent = hasComparison && previous !== 0 ? (current! - previous!) / Math.abs(previous!) * 100 : null;
  const percentText = percent === null ? current === 0 && previous === 0 ? "No change" : "No percentage baseline" : `${percent > 0 ? "+" : ""}${percent.toFixed(1)}%`;
  return <div className={`creator-metric creator-metric--${style}${show(current).length > 11 ? " creator-metric--long" : ""}`} data-metric={id}>
    <div className="creator-metric-head"><span title={label}>{label}</span><div className="creator-metric-menu" ref={menu}>
      <button type="button" className="creator-metric-more" aria-label={`Change visualization for ${label}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(value => !value)} onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}>⋮</button>
      {open && <div className="creator-metric-options" role="menu" aria-label={`${label} visualization`} onKeyDown={event => {
        if (event.key === "Escape") { setOpen(false); menu.current?.querySelector<HTMLButtonElement>(".creator-metric-more")?.focus(); return; }
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const choices = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
        if (!choices.length) return;
        const index = choices.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? choices.length - 1 : event.key === "ArrowDown" ? (index + 1) % choices.length : (index - 1 + choices.length) % choices.length;
        choices[next]?.focus();
      }}>
        {available.map(option => <button type="button" role="menuitemradio" aria-checked={style === option} key={option} disabled={!!context?.saving} onClick={() => { setOpen(false); void context?.setStyle(id, option); }}><StyleIcon style={option} />{option === "standard" ? "Standard KPI" : option === "trend" ? "Trend KPI" : option === "progress" ? "Progress KPI" : "Comparison KPI"}</button>)}
        <button type="button" role="menuitem" disabled={!!context?.saving} onClick={() => { setOpen(false); void context?.setStyle(id, "default"); }}><span className="creator-metric-reset-icon" aria-hidden="true">↺</span>Reset to Default</button>
      </div>}
    </div></div>
    <strong className="creator-metric-value" title={show(current)}>{show(current)}</strong>
    {style === "standard" && previous !== undefined && <small>{deltaText || "Comparison unavailable"}</small>}
    {style === "trend" && hasTrend && <Sparkline values={trend as number[]} format={show} />}
    {style === "progress" && hasProgress && <div className="creator-metric-progress"><div className="creator-metric-progress-track" role="progressbar" aria-label={progress!.label} aria-valuenow={progress!.numerator} aria-valuemin={0} aria-valuemax={progress!.denominator}><span style={{ width: `${progress!.numerator / progress!.denominator * 100}%` }} /></div><small>{progress!.numerator.toLocaleString()} of {progress!.denominator.toLocaleString()}</small></div>}
    {style === "comparison" && hasComparison && <div className="creator-metric-comparison"><small>Previous {show(previous)}</small><small>{percentText}</small></div>}
  </div>;
}
