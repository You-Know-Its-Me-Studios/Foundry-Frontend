import { Plus, Trash } from "@/components/icons";
import { Field } from "../../components/ui";
import {
  BUG_CATEGORY_LABELS,
  BUG_SEVERITY_LABELS,
  type TestBugCategory,
  type TestBugSeverity
} from "../../services/testing";
import type { BugDraftState } from "./draft";

interface BugsPanelProps {
  knownIssues?: string[];
  bugs: BugDraftState[];
  setBugs: React.Dispatch<React.SetStateAction<BugDraftState[]>>;
  onAddTimestampedBugDraft: () => void;
}

export function BugsPanel({
  knownIssues,
  bugs,
  setBugs,
  onAddTimestampedBugDraft
}: BugsPanelProps) {
  return (
    <section className="testing-panel" aria-labelledby="workbench-bugs-heading">
      {knownIssues && knownIssues.length > 0 && (
        <div className="testing-banner is-info" style={{ marginBottom: 10 }}>
          <strong>Known Issues (Do Not Re-Report)</strong>
          <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
            {knownIssues.map((issue, idx) => (
              <li key={idx}>{issue}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="testing-row-between">
        <div>
          <h2 id="workbench-bugs-heading">4. Structured Bugs &amp; Friction ({bugs.length})</h2>
          <p className="testing-muted">
            Log concrete bugs or UX friction items with exact reproduction steps.
          </p>
        </div>
        <button
          type="button"
          className="button subtle small"
          onClick={onAddTimestampedBugDraft}
        >
          <Plus size={14} aria-hidden="true" />
          Add Bug / Friction
        </button>
      </div>

      {bugs.map((bug, idx) => (
        <div key={bug.id} className="testing-bug-card">
          <div className="testing-row-between">
            <strong>Issue #{idx + 1}</strong>
            <button
              type="button"
              className="button subtle small"
              aria-label={`Remove bug ${idx + 1}`}
              onClick={() => setBugs(prev => prev.filter((_, i) => i !== idx))}
            >
              <Trash size={14} aria-hidden="true" />
              Remove
            </button>
          </div>
          <div className="testing-form-grid-3">
            <Field label="Category" name={`bug-cat-${idx}`}>
              <select
                value={bug.category}
                onChange={e =>
                  setBugs(prev =>
                    prev.map((item, i) =>
                      i === idx
                        ? { ...item, category: e.target.value as TestBugCategory }
                        : item
                    )
                  )
                }
              >
                {(Object.keys(BUG_CATEGORY_LABELS) as TestBugCategory[]).map(cat => (
                  <option key={cat} value={cat}>
                    {BUG_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Severity" name={`bug-sev-${idx}`}>
              <select
                value={bug.severity}
                onChange={e =>
                  setBugs(prev =>
                    prev.map((item, i) =>
                      i === idx
                        ? { ...item, severity: e.target.value as TestBugSeverity }
                        : item
                    )
                  )
                }
              >
                {(Object.keys(BUG_SEVERITY_LABELS) as TestBugSeverity[]).map(sev => (
                  <option key={sev} value={sev}>
                    {BUG_SEVERITY_LABELS[sev]}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Video Timestamp (sec, optional)" name={`bug-ts-${idx}`}>
              <input
                type="number"
                min={0}
                max={3600}
                value={bug.clipTimestampSec}
                onChange={e =>
                  setBugs(prev =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, clipTimestampSec: e.target.value } : item
                    )
                  )
                }
                placeholder="e.g. 24"
              />
            </Field>
          </div>

          <Field label="Summary" name={`bug-summary-${idx}`} required>
            <input
              type="text"
              value={bug.summary}
              onChange={e =>
                setBugs(prev =>
                  prev.map((item, i) =>
                    i === idx ? { ...item, summary: e.target.value } : item
                  )
                )
              }
              placeholder="Short factual title of the issue"
            />
          </Field>

          <Field label="Reproduction Steps" name={`bug-repro-${idx}`} required>
            <textarea
              rows={2}
              value={bug.reproSteps}
              onChange={e =>
                setBugs(prev =>
                  prev.map((item, i) =>
                    i === idx ? { ...item, reproSteps: e.target.value } : item
                  )
                )
              }
              placeholder="1. Open settings 2. Toggle fullscreen 3. Observe input freeze"
            />
          </Field>
        </div>
      ))}
    </section>
  );
}
