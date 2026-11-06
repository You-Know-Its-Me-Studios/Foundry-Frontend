import { useState } from "react";
import { usePageResource } from "../app/usePageResource";
import { ErrorBox } from "../components/ui";
import { workApi } from "./api";

export function WorkMeasurement() {
  const [open, setOpen] = useState(false), result = usePageResource("work:measurement", signal => workApi.measurement(signal), { enabled: open });
  return <section className="work-section"><h2>Work and improvement outcomes</h2><button onClick={() => setOpen(!open)} aria-expanded={open}>Inspect the last 30 days</button>{open && <>{result.error ? <><ErrorBox error={result.error} /><button onClick={() => void result.refresh()}>Retry measurement</button></> : result.loading ? <p role="status">Loading outcome counts…</p> : result.data && <><p>{result.data.definition}</p><p>{result.data.limits}</p>{result.data.groups.length ? <div className="table-scroll"><table><caption>Events since {new Date(result.data.since).toLocaleDateString()}</caption><thead><tr><th>Activity</th><th>Evidence</th><th>Cohort</th><th>Events</th><th>Distinct identifiers</th></tr></thead><tbody>{result.data.groups.map(row => <tr key={`${row.type}:${row.source}:${row.cohort}`}><th>{row.type.replaceAll("-", " ")}</th><td>{row.source === "server" ? "Recorded operation" : "Browser report"}</td><td>{row.cohort}</td><td>{row.events}</td><td>{row.people}</td></tr>)}</tbody></table></div> : <p>No measured public activity in this period. Demonstrations and staff activity do not stand in for member participation.</p>}</>}</>}</section>;
}
