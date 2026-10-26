import { controlLabel } from "./ui";
import { isDemoMode } from "../services/api";
import { useEffect, useState, useId, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Plus,
  Star,
  Trash,
  X,
} from "@phosphor-icons/react";
import type {
  EducationRecord,
  OpennessPreference,
  Opportunity,
  PortfolioItem,
  ProfessionalExperience,
  Profile,
  ShippedWork,
  TechnologyExperience,
} from "../domain/models";
import {
  categoryLabels,
  enumLabel,
  OPENNESS_OPTIONS,
  PROFICIENCIES,
  PROJECT_CATEGORIES,
  uiLabel,
} from "../domain/labels";
import { Badge, ErrorBox, Field, MediaLink, Tags, UploadField } from "./ui";
export const categoryOptions = PROJECT_CATEGORIES.map(([value, label]) => ({
  value,
  label,
}));
export function MultiSelect({
  label,
  options,
  value,
  onChange,
  searchable = false,
  resetKey,
  name,
  error,
  hint,
  required,
}: {
  label: string;
  searchable?: boolean;
  resetKey?: number;
  name?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  options: readonly { value: string; label: string; group?: string }[];
  value: readonly string[];
  onChange: (value: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const searchId = useId();
  const selector = useRef<HTMLDetailsElement>(null);
  useEffect(() => setQuery(""), [resetKey]);
  const visible = options.filter(
    (o) =>
      !query ||
      `${o.label} ${o.group || ""}`.toLowerCase().includes(query.toLowerCase()),
  );
  const [selected, setSelected] = useState<readonly string[]>(value);
  const selectionKey = value.join("|");
  useEffect(() => {
    setSelected(value);
  }, [selectionKey]);
  const choose = (next: string[]) => {
    setSelected(next);
    onChange(next);
  };
  const choices = (
    <>
      {searchable && (
        <Field label={`Search ${label}`} labelHidden={!isDemoMode}>
          <input
            type="search"
            placeholder={!isDemoMode ? "Search Options" : undefined}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-controls={searchId}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
          />
        </Field>
      )}
      {searchable && !visible.length && (
        <p className="small muted">No matching options.</p>
      )}
      <div className="option-grid" id={searchId}>
        {visible.map((o, index) => (
          <div className="multi-option" key={o.value}>
            {o.group &&
              (index === 0 || visible[index - 1].group !== o.group) && (
                <h4>{o.group}</h4>
              )}
            <label
              className={`choice-chip ${selected.includes(o.value) ? "selected" : ""}`}
            >
              <input
                type="checkbox"
                checked={selected.includes(o.value)}
                onChange={(e) =>
                  choose(
                    e.target.checked
                      ? [...selected, o.value]
                      : selected.filter((v) => v !== o.value),
                  )
                }
              />
              {o.label}
            </label>
          </div>
        ))}
      </div>
    </>
  );
  return (
    <fieldset
      className={`multi-select ${searchable ? "searchable" : ""} ${error ? "field-invalid" : ""}`}
      data-field={name}
    >
      <legend>
        {uiLabel(label)}
        {required && (
          <span className="required" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </legend>
      {hint && (
        <p className="small muted" id={searchId + "-hint"}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={searchId + "-error"}>
          {error}
        </p>
      )}
      {selected.length > 0 && (
        <div className="selected-values">
          {selected.map((v) => (
            <span key={v}>
              {options.find((o) => o.value === v)?.label || enumLabel(v)}
              <button
                type="button"
                aria-label={`Remove ${options.find((o) => o.value === v)?.label || v}`}
                onClick={() => {
                  choose(selected.filter((x) => x !== v));
                  if (!isDemoMode)
                    requestAnimationFrame(() =>
                      selector.current
                        ?.querySelector<HTMLElement>("summary")
                        ?.focus(),
                    );
                }}
              >
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
      )}
      {!isDemoMode ? (
        <details ref={selector}>
          <summary
            aria-label={`Choose ${label}`}
            aria-required={required || undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={
              [hint && searchId + "-hint", error && searchId + "-error"]
                .filter(Boolean)
                .join(" ") || undefined
            }
          >
            {selected.length ? "Edit Selections" : "Select"}
          </summary>
          {choices}
        </details>
      ) : (
        <>
          {searchable && (
            <Field label={`Search ${label}`}>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-controls={searchId}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
              />
            </Field>
          )}
          {searchable && !visible.length && (
            <p className="small muted">No matching options.</p>
          )}
          <div className="option-grid" id={searchId}>
            {visible.map((o, index) => (
              <div className="multi-option" key={o.value}>
                {o.group &&
                  (index === 0 || visible[index - 1].group !== o.group) && (
                    <h4>{o.group}</h4>
                  )}
                <label
                  className={`choice-chip ${selected.includes(o.value) ? "selected" : ""}`}
                  key={o.value}
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(o.value)}
                    onChange={(e) =>
                      choose(
                        e.target.checked
                          ? [...selected, o.value]
                          : selected.filter((v) => v !== o.value),
                      )
                    }
                  />
                  {o.label}
                </label>
              </div>
            ))}
          </div>
        </>
      )}
    </fieldset>
  );
}
export function OpennessEditor({
  value,
  mode,
  onChange,
  onModeChange,
}: {
  value: OpennessPreference[];
  mode: Profile["opennessMatch"];
  onChange: (value: OpennessPreference[]) => void;
  onModeChange: (mode: Profile["opennessMatch"]) => void;
}) {
  return (
    <section className="openness-editor">
      <h2>What I’m Open To</h2>
      {["Compensation", "Professional Opportunities"].map((group) => (
        <fieldset key={group}>
          <legend>{group}</legend>
          <div className="option-grid">
            {OPENNESS_OPTIONS.filter((o) => o[2] === group).map(
              ([kind, label]) => (
                <label
                  className={`choice-chip ${value.some((p) => p.kind === kind) ? "selected" : ""}`}
                  key={kind}
                >
                  <input
                    type="checkbox"
                    checked={value.some((p) => p.kind === kind)}
                    onChange={(e) =>
                      onChange(
                        e.target.checked
                          ? [
                              ...value,
                              { kind, preferred: false, conditions: "" },
                            ]
                          : value.filter((p) => p.kind !== kind),
                      )
                    }
                  />
                  {label}
                </label>
              ),
            )}
          </div>
        </fieldset>
      ))}
      {value.length > 0 && (
        <div className="preference-conditions">
          {value.map((item) => (
            <div className="preference-row" key={item.kind}>
              <div className="section-heading">
                <strong>{enumLabel(item.kind)}</strong>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={item.preferred}
                    onChange={(e) =>
                      onChange(
                        value.map((x) =>
                          x.kind === item.kind
                            ? { ...x, preferred: e.target.checked }
                            : x,
                        ),
                      )
                    }
                  />
                  <span>Preferred</span>
                </label>
              </div>
              <Field label={`${enumLabel(item.kind)} Conditions`}>
                <input
                  value={item.conditions}
                  maxLength={300}
                  onChange={(e) =>
                    onChange(
                      value.map((x) =>
                        x.kind === item.kind
                          ? { ...x, conditions: e.target.value }
                          : x,
                      ),
                    )
                  }
                  placeholder="Optional limits or conditions"
                />
              </Field>
            </div>
          ))}
        </div>
      )}
      <Field
        label="Preference Matching"
        hint="Use a required combination only if every selected preference must be provided."
      >
        <select
          value={mode}
          onChange={(e) =>
            onModeChange(e.target.value as Profile["opennessMatch"])
          }
        >
          <option value="any">Accept Selected Alternatives</option>
          <option value="all">Require the Selected Combination</option>
        </select>
      </Field>
    </section>
  );
}
export function PreferenceSummary({
  profile,
  full = false,
}: {
  profile: Profile;
  full?: boolean;
}) {
  if (!profile.openness.length) return null;
  const preferred = profile.openness.filter((x) => x.preferred);
  const visible = full
    ? profile.openness
    : (preferred.length ? preferred : profile.openness).slice(0, 2);
  return (
    <div className={full ? "openness-public" : "preference-summary"}>
      {full && (
        <>
          <h2>What I’m Open To</h2>
          {profile.opennessMatch === "all" && (
            <Badge>Required Combination</Badge>
          )}
        </>
      )}
      {visible.map((p) => (
        <div className="openness-item" key={p.kind}>
          <div>
            {p.preferred && (
              <Star size={13} weight="fill" aria-label="Preferred" />
            )}
            <span>{enumLabel(p.kind)}</span>
            {full && p.preferred && <Badge>Preferred</Badge>}
          </div>
          {full && p.conditions && <p>{p.conditions}</p>}
        </div>
      ))}
      {!full && profile.openness.length > visible.length && (
        <span className="small muted">
          +{profile.openness.length - visible.length} Preferences
        </span>
      )}
    </div>
  );
}
export function OpportunityEditor({
  value,
  onChange,
}: {
  value: Opportunity[];
  onChange: (value: Opportunity[]) => void;
}) {
  return (
    <section className="opportunity-editor">
      <h3>Additional Opportunities</h3>
      {value.map((item) => (
        <div
          className="opportunity-row"
          key={item.id}
          role="group"
          aria-label={`${enumLabel(item.kind)} Opportunity`}
        >
          <div className="form-row">
            <Field label="Opportunity">
              <select
                value={item.kind}
                onChange={(e) =>
                  onChange(
                    value.map((x) =>
                      x.id === item.id
                        ? { ...x, kind: e.target.value as Opportunity["kind"] }
                        : x,
                    ),
                  )
                }
              >
                {OPENNESS_OPTIONS.map(([id, label]) => (
                  <option key={id} value={id}>
                    {enumLabel(label)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Availability">
              <select
                value={item.timing}
                onChange={(e) =>
                  onChange(
                    value.map((x) =>
                      x.id === item.id
                        ? {
                            ...x,
                            timing: e.target.value as Opportunity["timing"],
                          }
                        : x,
                    ),
                  )
                }
              >
                <option value="current">Currently Provided</option>
                <option value="potential">Potential / Conditional</option>
              </select>
            </Field>
          </div>
          <Field
            label="Opportunity Conditions"
            required={item.timing === "potential"}
          >
            <textarea
              rows={2}
              maxLength={500}
              value={item.conditions}
              onChange={(e) =>
                onChange(
                  value.map((x) =>
                    x.id === item.id ? { ...x, conditions: e.target.value } : x,
                  ),
                )
              }
            />
          </Field>
          <button
            className="text-link small"
            type="button"
            onClick={() => onChange(value.filter((x) => x.id !== item.id))}
          >
            Remove Opportunity
          </button>
        </div>
      ))}
      <button
        type="button"
        className="button subtle small"
        onClick={() =>
          onChange([
            ...value,
            {
              id: `opportunity-${crypto.randomUUID()}`,
              kind: "release-credit",
              timing: "current",
              conditions: "",
            },
          ])
        }
      >
        <Plus size={15} />
        Add Opportunity
      </button>
    </section>
  );
}
export function OpportunitySummary({ items = [] }: { items?: Opportunity[] }) {
  if (!items.length) return null;
  return (
    <div className="opportunities-summary">
      {(["current", "potential"] as const)
        .filter((t) => items.some((x) => x.timing === t))
        .map((t) => (
          <section key={t}>
            <h4>
              {t === "current"
                ? "Currently Provided"
                : "Potential Opportunities"}
            </h4>
            {items
              .filter((x) => x.timing === t)
              .map((x) => (
                <div key={x.id}>
                  <strong>
                    {x.kind === "full-time" && t === "current"
                      ? "Full-Time Position"
                      : enumLabel(x.kind)}
                  </strong>
                  {x.conditions && <p>{x.conditions}</p>}
                </div>
              ))}
          </section>
        ))}
    </div>
  );
}
function OrderedRecords<T extends { id: string }>({
  title,
  items,
  label,
  onChange,
  create,
  render,
}: {
  title: string;
  items: T[];
  label: (item: T) => string;
  onChange: (items: T[]) => void;
  create: () => T;
  render: (item: T, change: (input: Partial<T>) => void) => ReactNode;
}) {
  const [openId, setOpenId] = useState<string>();
  const move = (i: number, delta: number) => {
    const next = [...items];
    [next[i], next[i + delta]] = [next[i + delta], next[i]];
    onChange(next);
  };
  return (
    <section className="record-group">
      <div className="section-heading">
        <h2>{title}</h2>
        <Badge>{items.length}</Badge>
      </div>
      {items.map((item, i) => (
        <details
          className="record-editor"
          key={item.id}
          open={openId === item.id}
          onToggle={(e) => {
            if ((e.target as HTMLDetailsElement).open) setOpenId(item.id);
            else if (openId === item.id) setOpenId(undefined);
          }}
        >
          <summary>
            {label(item) ||
              (title === "Portfolio & Case Studies"
                ? "New Case Study"
                : `New ${title.replace(/s$/, "")}`)}
          </summary>
          <div className="record-actions">
            <button
              className="icon-button"
              type="button"
              aria-label={`Move ${label(item) || title} Up`}
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              <ArrowUp size={17} />
            </button>
            <button
              className="icon-button"
              type="button"
              aria-label={`Move ${label(item) || title} Down`}
              disabled={i === items.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown size={17} />
            </button>
            <button
              className="button subtle small"
              type="button"
              onClick={() => onChange(items.filter((x) => x.id !== item.id))}
            >
              <Trash size={15} />
              Remove Record
            </button>
          </div>
          {render(item, (change) =>
            onChange(
              items.map((x) => (x.id === item.id ? { ...x, ...change } : x)),
            ),
          )}
        </details>
      ))}
      <button
        type="button"
        className="button subtle"
        onClick={() => {
          const next = create();
          onChange([...items, next]);
          setOpenId(next.id);
        }}
      >
        <Plus size={16} />
        Add{controlLabel(" ")}
        {controlLabel(
          title === "Technology Experience"
            ? "Tool or Technology"
            : title === "Professional Experience"
              ? "Position"
              : title === "Shipped Work"
                ? "Release"
                : title === "Education & Training"
                  ? "Education or Training"
                  : "Case Study",
        )}
      </button>
    </section>
  );
}
export function ProfessionalEditor({
  value,
  onChange,
  section,
}: {
  value: Profile;
  onChange: (input: Partial<Profile>) => void;
  section: "experience" | "portfolio";
}) {
  const p = value;
  const recordId = () => crypto.randomUUID();
  return section === "experience" ? (
    <>
      <p className="muted">
        Add tools you use and link examples. Employment and training are
        optional.
      </p>
      <OrderedRecords<TechnologyExperience>
        title="Technology Experience"
        items={p.technologyExperience}
        label={(x) => x.name}
        onChange={(technologyExperience) => onChange({ technologyExperience })}
        create={() => ({
          id: recordId(),
          name: "",
          kind: "ai-tool",
          startedAt: "",
          usage: "current",
          proficiency: "working",
          purpose: "",
          portfolioIds: [],
        })}
        render={(x, set) => (
          <>
            <div className="form-row">
              <Field label="Tool or Technology" required>
                <input
                  value={x.name}
                  onChange={(e) => set({ name: e.target.value })}
                />
              </Field>
              <Field label="Experience Type">
                <select
                  value={x.kind}
                  onChange={(e) =>
                    set({
                      kind: e.target.value as TechnologyExperience["kind"],
                    })
                  }
                >
                  <option value="ai-tool">AI Tool</option>
                  <option value="technology">Technology</option>
                </select>
              </Field>
            </div>
            <div className="form-row">
              <Field label="Started Using" required>
                <input
                  type="month"
                  value={x.startedAt}
                  onChange={(e) => set({ startedAt: e.target.value })}
                />
              </Field>
              <Field
                label="Active Months"
                hint="Optional; exclude time you were not using it."
              >
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={x.activeMonths ?? ""}
                  onChange={(e) =>
                    set({
                      activeMonths: e.target.value
                        ? Number(e.target.value)
                        : undefined,
                    })
                  }
                />
              </Field>
            </div>
            <div className="form-row">
              <Field label="Usage">
                <select
                  value={x.usage}
                  onChange={(e) =>
                    set({
                      usage: e.target.value as TechnologyExperience["usage"],
                    })
                  }
                >
                  {["current", "recent", "past"].map((v) => (
                    <option key={v} value={v}>
                      {enumLabel(v)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Self-Assessed Proficiency">
                <select
                  value={x.proficiency}
                  onChange={(e) =>
                    set({
                      proficiency: e.target
                        .value as TechnologyExperience["proficiency"],
                    })
                  }
                >
                  {PROFICIENCIES.map(([id, label]) => (
                    <option key={id} value={id}>
                      {enumLabel(label)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <p className="small muted proficiency-definition">
              {PROFICIENCIES.find(([id]) => id === x.proficiency)?.[2]}
            </p>
            <Field label="What I Use It For" required>
              <textarea
                rows={3}
                value={x.purpose}
                onChange={(e) => set({ purpose: e.target.value })}
              />
            </Field>
            <MultiSelect
              label="Relevant Work Examples"
              options={p.portfolio.map((item) => ({
                value: item.id,
                label: item.title,
              }))}
              value={x.portfolioIds}
              onChange={(portfolioIds) => set({ portfolioIds })}
            />
          </>
        )}
      />
      <details>
        <summary>Employment & Professional Experience</summary>
        <OrderedRecords<ProfessionalExperience>
          title="Professional Experience"
          items={p.professionalExperience}
          label={(x) => x.role}
          onChange={(professionalExperience) =>
            onChange({ professionalExperience })
          }
          create={() => ({
            id: recordId(),
            role: "",
            organization: "",
            startDate: "",
            current: true,
            responsibilities: "",
            accomplishments: "",
          })}
          render={(x, set) => (
            <>
              <Field label="Role" required>
                <input
                  value={x.role}
                  onChange={(e) => set({ role: e.target.value })}
                />
              </Field>
              <Field label="Organization, Studio or Independent Work" required>
                <input
                  value={x.organization}
                  onChange={(e) => set({ organization: e.target.value })}
                />
              </Field>
              <div className="form-row">
                <Field label="Start Date" required>
                  <input
                    type="month"
                    value={x.startDate}
                    onChange={(e) => set({ startDate: e.target.value })}
                  />
                </Field>
                {!x.current && (
                  <Field label="End Date" required>
                    <input
                      type="month"
                      value={x.endDate || ""}
                      onChange={(e) => set({ endDate: e.target.value })}
                    />
                  </Field>
                )}
              </div>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={x.current}
                  onChange={(e) =>
                    set({ current: e.target.checked, endDate: undefined })
                  }
                />
                <span>Current Position</span>
              </label>
              <Field label="Responsibilities" required>
                <textarea
                  rows={3}
                  value={x.responsibilities}
                  onChange={(e) => set({ responsibilities: e.target.value })}
                />
              </Field>
              <Field label="Specific Accomplishments or Contributions" required>
                <textarea
                  rows={3}
                  value={x.accomplishments}
                  onChange={(e) => set({ accomplishments: e.target.value })}
                />
              </Field>
              <Field label="Supporting Link">
                <input
                  value={x.url || ""}
                  onChange={(e) => set({ url: e.target.value })}
                />
              </Field>
            </>
          )}
        />
      </details>
      <details>
        <summary>Education & Training</summary>
        <OrderedRecords<EducationRecord>
          title="Education & Training"
          items={p.education}
          label={(x) => x.title}
          onChange={(education) => onChange({ education })}
          create={() => ({
            id: recordId(),
            kind: "independent-study",
            title: "",
            provider: "",
            startDate: "",
          })}
          render={(x, set) => (
            <>
              <Field label="Education Type">
                <select
                  value={x.kind}
                  onChange={(e) =>
                    set({ kind: e.target.value as EducationRecord["kind"] })
                  }
                >
                  {[
                    "education",
                    "certification",
                    "course",
                    "independent-study",
                  ].map((v) => (
                    <option key={v} value={v}>
                      {enumLabel(v)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Title" required>
                <input
                  value={x.title}
                  onChange={(e) => set({ title: e.target.value })}
                />
              </Field>
              <Field label="Provider or Institution" required>
                <input
                  value={x.provider}
                  onChange={(e) => set({ provider: e.target.value })}
                />
              </Field>
              <div className="form-row">
                <Field label="Start Date" required>
                  <input
                    type="month"
                    value={x.startDate}
                    onChange={(e) => set({ startDate: e.target.value })}
                  />
                </Field>
                <Field label="End Date">
                  <input
                    type="month"
                    value={x.endDate || ""}
                    onChange={(e) => set({ endDate: e.target.value })}
                  />
                </Field>
              </div>
              <Field label="Supporting Link">
                <input
                  value={x.url || ""}
                  onChange={(e) => set({ url: e.target.value })}
                />
              </Field>
            </>
          )}
        />
      </details>
    </>
  ) : (
    <>
      <p className="muted">
        A case study explains one piece of work and your contribution. Add a
        shipped release below when it has been released. These samples are part
        of your free profile.
      </p>
      <OrderedRecords<PortfolioItem>
        title="Portfolio & Case Studies"
        items={p.portfolio}
        label={(x) => x.title}
        onChange={(portfolio) =>
          onChange({
            portfolio,
            technologyExperience: p.technologyExperience.map((t) => ({
              ...t,
              portfolioIds: t.portfolioIds.filter((id) =>
                portfolio.some((x) => x.id === id),
              ),
            })),
          })
        }
        create={() => ({
          id: `portfolio-${recordId()}`,
          title: "",
          description: "",
          kind: "demonstration",
          url: "",
        })}
        render={(x, set) => (
          <>
            <Field label="Case Study Title" required>
              <input
                value={x.title}
                onChange={(e) => set({ title: e.target.value })}
              />
            </Field>
            <Field label="Work Type">
              <select
                value={x.kind || "other"}
                onChange={(e) =>
                  set({ kind: e.target.value as PortfolioItem["kind"] })
                }
              >
                {[
                  "code",
                  "playable",
                  "demonstration",
                  "art-design",
                  "technical-breakdown",
                  "other",
                ].map((v) => (
                  <option key={v} value={v}>
                    {enumLabel(v)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Contribution & Result" required>
              <textarea
                rows={4}
                value={x.description}
                onChange={(e) => set({ description: e.target.value })}
              />
            </Field>
            <Field label="Work Link">
              <input
                value={x.url || ""}
                onChange={(e) => set({ url: e.target.value })}
              />
            </Field>
            <UploadField onStored={(mediaId) => set({ mediaId })} />
            {x.mediaId && (
              <MediaLink mediaId={x.mediaId} label="Open Attachment" />
            )}
            <details>
              <summary>AI-Assisted Work</summary>
              <Field label="What AI Handled">
                <textarea
                  rows={2}
                  value={x.aiContribution || ""}
                  onChange={(e) => set({ aiContribution: e.target.value })}
                />
              </Field>
              <Field label="What I Handled">
                <textarea
                  rows={2}
                  value={x.humanContribution || ""}
                  onChange={(e) => set({ humanContribution: e.target.value })}
                />
              </Field>
              <Field label="Review & Corrections">
                <textarea
                  rows={3}
                  value={x.review || ""}
                  onChange={(e) => set({ review: e.target.value })}
                />
              </Field>
            </details>
          </>
        )}
      />
      <OrderedRecords<ShippedWork>
        title="Shipped Work"
        items={p.shippedWork}
        label={(x) => x.title}
        onChange={(shippedWork) => onChange({ shippedWork })}
        create={() => ({
          id: recordId(),
          title: "",
          kind: "application",
          releasedAt: "",
          platforms: "",
          url: "",
          collaboration: "team",
          role: "",
          contribution: "",
          tools: [],
        })}
        render={(x, set) => (
          <>
            <Field label="Release Title" required>
              <input
                value={x.title}
                onChange={(e) => set({ title: e.target.value })}
              />
            </Field>
            <div className="form-row">
              <Field label="Release Type">
                <select
                  value={x.kind}
                  onChange={(e) =>
                    set({ kind: e.target.value as ShippedWork["kind"] })
                  }
                >
                  {[
                    "game",
                    "application",
                    "plugin",
                    "library",
                    "website",
                    "other",
                  ].map((v) => (
                    <option key={v} value={v}>
                      {enumLabel(v)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Release Date" required>
                <input
                  type="date"
                  value={x.releasedAt}
                  onChange={(e) => set({ releasedAt: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Platform" required>
              <input
                value={x.platforms}
                onChange={(e) => set({ platforms: e.target.value })}
              />
            </Field>
            <Field label="Release, Store, Repository or Demo Link" required>
              <input
                value={x.url}
                onChange={(e) => set({ url: e.target.value })}
              />
            </Field>
            <Field label="Project Size">
              <select
                value={x.collaboration}
                onChange={(e) =>
                  set({
                    collaboration: e.target
                      .value as ShippedWork["collaboration"],
                  })
                }
              >
                <option value="solo">Solo Project</option>
                <option value="team">Team Project</option>
              </select>
            </Field>
            <Field label="My Role" required>
              <input
                value={x.role}
                onChange={(e) => set({ role: e.target.value })}
              />
            </Field>
            <Field label="My Contribution" required>
              <textarea
                rows={4}
                value={x.contribution}
                onChange={(e) => set({ contribution: e.target.value })}
              />
            </Field>
            <Field label="Tools & Technology">
              <input
                value={x.tools.join(", ")}
                onChange={(e) =>
                  set({
                    tools: e.target.value.split(",").map((x) => x.trimStart()),
                  })
                }
              />
            </Field>
          </>
        )}
      />
    </>
  );
}
export function ProfessionalSections({ profile: p }: { profile: Profile }) {
  return (
    <>
      {p.portfolio.length > 0 && (
        <section className="detail-section" id="portfolio">
          <h2>Portfolio & Case Studies</h2>
          {p.portfolio.map((item) => (
            <article className="professional-entry" key={item.id}>
              <Badge>{enumLabel(item.kind || "other")}</Badge>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <div className="actions">
                {item.url && (
                  <a
                    className="text-link"
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View Work <ArrowUpRight size={15} />
                  </a>
                )}
                {item.mediaId && (
                  <MediaLink mediaId={item.mediaId} label="Open Attachment" />
                )}
              </div>
              {(item.aiContribution ||
                item.humanContribution ||
                item.review) && (
                <details>
                  <summary>AI Contribution & Human Review</summary>
                  <dl>
                    {item.aiContribution && (
                      <>
                        <dt>AI Contribution</dt>
                        <dd>{item.aiContribution}</dd>
                      </>
                    )}
                    {item.humanContribution && (
                      <>
                        <dt>My Contribution</dt>
                        <dd>{item.humanContribution}</dd>
                      </>
                    )}
                    {item.review && (
                      <>
                        <dt>Review & Corrections</dt>
                        <dd>{item.review}</dd>
                      </>
                    )}
                  </dl>
                </details>
              )}
            </article>
          ))}
        </section>
      )}
      {p.shippedWork.length > 0 && (
        <section className="detail-section">
          <h2>Shipped Work</h2>
          {p.shippedWork.map((x) => (
            <article className="professional-entry" key={x.id}>
              <div className="tags">
                <Badge>
                  {x.collaboration === "team" ? "Team Release" : "Solo Release"}
                </Badge>
                <Badge>{x.platforms}</Badge>
              </div>
              <h3>{x.title}</h3>
              <p className="small muted">
                {x.releasedAt} · {x.role}
              </p>
              <p>{x.contribution}</p>
              <Tags items={x.tools} />
              <a
                className="text-link"
                href={x.url}
                target="_blank"
                rel="noreferrer"
              >
                Release / Demo <ArrowUpRight size={15} />
              </a>
            </article>
          ))}
        </section>
      )}
      {p.professionalExperience.length > 0 && (
        <section className="detail-section">
          <div className="section-heading">
            <h2>Professional Experience</h2>
            <Badge>Self-Reported</Badge>
          </div>
          {p.professionalExperience.map((x) => (
            <article className="professional-entry" key={x.id}>
              <h3>{x.role}</h3>
              <strong>{x.organization}</strong>
              <p className="small muted">
                {x.startDate} — {x.current ? "Present" : x.endDate}
              </p>
              <p>{x.accomplishments}</p>
              <details>
                <summary>Responsibilities</summary>
                <p>{x.responsibilities}</p>
                {x.url && (
                  <a
                    className="text-link"
                    href={x.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Supporting Work <ArrowUpRight size={15} />
                  </a>
                )}
              </details>
            </article>
          ))}
        </section>
      )}
      {p.technologyExperience.length > 0 && (
        <section className="detail-section">
          <div className="section-heading">
            <h2>AI Tools & Technology</h2>
            <Badge>Self-Assessed</Badge>
          </div>
          {p.technologyExperience.map((x) => (
            <article className="technology-entry" key={x.id}>
              <div className="section-heading">
                <h3>{x.name}</h3>
                <div className="tags">
                  <Badge>{enumLabel(x.proficiency)}</Badge>
                  <Badge>{enumLabel(x.usage)}</Badge>
                </div>
              </div>
              <p className="small muted">
                Since {x.startedAt}
                {x.activeMonths !== undefined
                  ? ` · ${x.activeMonths} active months`
                  : ""}
              </p>
              <p>{x.purpose}</p>
              {x.portfolioIds.length > 0 && (
                <div className="example-links">
                  {x.portfolioIds.map((id) => (
                    <a className="text-link small" href="#portfolio" key={id}>
                      {p.portfolio.find((x) => x.id === id)?.title ||
                        "Work Example"}
                      <ArrowUpRight size={13} />
                    </a>
                  ))}
                </div>
              )}
            </article>
          ))}
        </section>
      )}
      {p.education.length > 0 && (
        <section className="detail-section">
          <h2>Education & Training</h2>
          {p.education.map((x) => (
            <article className="professional-entry" key={x.id}>
              <Badge>{enumLabel(x.kind)}</Badge>
              <h3>{x.title}</h3>
              <p>{x.provider}</p>
              <p className="small muted">
                {x.startDate}
                {x.endDate ? ` — ${x.endDate}` : ""}
              </p>
              {x.url && (
                <a
                  className="text-link small"
                  href={x.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Supporting Link <ArrowUpRight size={14} />
                </a>
              )}
            </article>
          ))}
        </section>
      )}
      {p.openness.length > 0 && (
        <section className="detail-section">
          <PreferenceSummary profile={p} full />
        </section>
      )}
    </>
  );
}
