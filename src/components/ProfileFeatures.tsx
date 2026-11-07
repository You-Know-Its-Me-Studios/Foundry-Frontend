import { mergeView, useRelatedData } from "../app/data";
import { useApp } from "../app/state";
import { portfolioDestination } from "../services/portfolioDestination";
import { toolOptions } from "../domain/profile-options";
import { useExpansion, expansionServices } from "../app/expansion";
import { controlLabel } from "./ui";
import { isDemoMode } from "../services/api";
import { useEffect, useState, useId, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  FileText,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import type {
  EducationRecord,
  ProfileOpenness,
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
import {
  Badge,
  ErrorBox,
  Field,
  MediaLink,
  MediaImage,
  Tags,
  UploadField,
} from "./ui";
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
  allowCustom = false,
  resetKey,
  name,
  error,
  hint,
  required,
}: {
  label: string;
  searchable?: boolean;
  allowCustom?: boolean;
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
  useEffect(() => setQuery(""), [resetKey]);
  const visible = options.filter(
    (o) =>
      !query ||
      `${o.label} ${o.group || ""}`.toLowerCase().includes(query.toLowerCase()),
  );
  const groups = new Map<string, typeof visible>();
  for (const option of visible) {
    const group = option.group || "";
    const items = groups.get(group);
    if (items) items.push(option);
    else groups.set(group, [option]);
  }
  const [selected, setSelected] = useState<readonly string[]>(value);
  const selectionKey = value.join("|");
  useEffect(() => {
    setSelected(value);
  }, [selectionKey]);
  const choose = (next: string[]) => {
    setSelected(next);
    onChange(next);
  };
  const choice = (option: typeof visible[number]) => (
    <label key={option.value} className={`choice-chip ${selected.includes(option.value) ? "selected" : ""}`}>
      <input type="checkbox" checked={selected.includes(option.value)} onChange={event => {
        choose(event.target.checked ? [...selected, option.value] : selected.filter(value => value !== option.value));
        if (event.target.checked) setQuery("");
      }} />
      <span>{option.label}</span>
    </label>
  );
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
              if (e.key === "Enter" && !e.defaultPrevented && !e.nativeEvent.isComposing && e.keyCode !== 229 && !e.altKey && !e.ctrlKey && !e.metaKey) {
                e.preventDefault();
                if (
                  allowCustom &&
                  query.trim() &&
                  !selected.some(
                    (v) => v.toLowerCase() === query.trim().toLowerCase(),
                  )
                ) {
                  choose([...selected, query.trim()]);
                  setQuery("");
                }
              }
            }}
          />
        </Field>
      )}
      {allowCustom &&
        query.trim() &&
        !selected.some(
          (v) => v.toLowerCase() === query.trim().toLowerCase(),
        ) && (
          <button
            type="button"
            className="text-link"
            onClick={() => {
              choose([...selected, query.trim()]);
              setQuery("");
            }}
          >
            Add “{query.trim()}”
          </button>
        )}
      {searchable && !visible.length && !allowCustom && (
        <p className="small muted">No matching options.</p>
      )}
      <div className="multi-select-options" id={searchId}>
        {Array.from(groups, ([group, items]) => group ? (
          <fieldset className="multi-select-group" key={group}>
            <legend>{group}</legend>
            <div className="option-grid">{items.map(choice)}</div>
          </fieldset>
        ) : <div className="option-grid" key="ungrouped">{items.map(choice)}</div>)}
      </div>
    </>
  );
  return (
    <fieldset
      className={`multi-select ${searchable ? "searchable" : ""} ${error ? "field-invalid" : ""}`}
      data-field={name}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? searchId + "-error" : undefined}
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
                }}
              >
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
      )}
      {choices}
    </fieldset>
  );
}
export function OpennessEditor({
  value,
  onChange,
}: {
  value: ProfileOpenness[];
  onChange: (value: ProfileOpenness[]) => void;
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
                          ? [...value, { kind }]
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
  const visible = full ? profile.openness : profile.openness.slice(0, 2);
  return (
    <div className={full ? "openness-public" : "preference-summary"}>
      {full && (
        <>
          <h2>What I’m Open To</h2>
        </>
      )}
      {visible.map((p) => (
        <div className="openness-item" key={p.kind}>
          <div>
            <span>{enumLabel(p.kind)}</span>
          </div>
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
function OrderedRecords<T extends { id: string }>({ title, items, label, metadata, onChange, create, render }: {
  title: string;
  items: T[];
  label: (item: T) => string;
  metadata?: (item: T) => string;
  onChange: (items: T[]) => void;
  create: () => T;
  render: (item: T, change: (input: Partial<T>) => void) => ReactNode;
}) {
  const [openId, setOpenId] = useState<string>();
  const id = useId();
  const move = (index: number, delta: number) => {
    if (index + delta < 0 || index + delta >= items.length) return;
    const next = [...items];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    onChange(next);
  };
  const singular = title === "Technology Experience" ? "Tool or Technology" : title === "Professional Experience" ? "Position" : title === "Shipped Work" ? "Release" : title === "Education & Training" ? "Education or Training" : title === "Work Samples" ? "Work Sample" : "Case Study";
  return <section className="profile-record-section">
    <h2>{title} <span className="record-count">({items.length})</span></h2>
    {!items.length && <p className="muted record-empty">{title === "Professional Experience" ? "Add relevant employment, freelance or other professional experience. This is optional." : title === "Education & Training" ? "Add education, courses or training you would like to share. This is optional." : `Add ${singular.toLowerCase()} details to help people understand your work.`}</p>}
    {items.length > 0 && <div className="profile-record-list">{items.map((item, index) => {
      const expanded = openId === item.id;
      const name = label(item) || `New ${singular}`;
      const panelId = `${id}-${item.id}`;
      return <article className={`profile-record${expanded ? " is-expanded" : ""}`} key={item.id}>
        <div className="profile-record-row"><div className="profile-record-identity"><strong>{name}</strong>{metadata && <span className="muted small">{metadata(item)}</span>}</div><button className="button subtle small" type="button" aria-expanded={expanded} aria-controls={panelId} onClick={() => setOpenId(expanded ? undefined : item.id)}>{expanded ? "Done" : "Edit"}</button><button className="button subtle small" type="button" aria-label={`Remove ${name}`} onClick={() => { onChange(items.filter(value => value.id !== item.id)); if (expanded) setOpenId(undefined); }}>Remove</button></div>
        {expanded && <div className="profile-record-fields" id={panelId}><div className="record-actions"><button className="icon-button" type="button" aria-label={`Move ${name} Up`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={17} /></button><button className="icon-button" type="button" aria-label={`Move ${name} Down`} disabled={index === items.length - 1} onClick={() => move(index, 1)}><ArrowDown size={17} /></button></div>{render(item, patch => onChange(items.map(value => value.id === item.id ? { ...value, ...patch } : value)))}</div>}
      </article>;
    })}</div>}
    <button type="button" className="button subtle" onClick={() => { const next = create(); onChange([...items, next]); setOpenId(next.id); }}><Plus size={16} />Add {singular}</button>
  </section>;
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
        metadata={(x) => `${enumLabel(x.proficiency)} · ${x.portfolioIds.length} work ${x.portfolioIds.length === 1 ? "link" : "links"}`}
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
              <Field label="Self-Assessed Proficiency" hint={PROFICIENCIES.find(([id]) => id === x.proficiency)?.[2]}>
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
      <section>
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
      </section>
      <section>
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
      </section>
    </>
  ) : (
    <>
      <section className="record-group operational-section">
        <h2>Portfolio</h2>
        <div className="actions">
          <Link className="button subtle" to="/workspace/publishing">
            Manage Your Portfolio Destination
          </Link>
        </div>
        <p className="small muted">Use one active Foundry-created presentation or an external portfolio link. Work samples below remain part of your profile.</p>
      </section>
      {(["sample", "case-study"] as const).map((presentation) => (
        <OrderedRecords<PortfolioItem>
          key={presentation}
          title={presentation === "sample" ? "Work Samples" : "Case Studies"}
          items={p.portfolio.filter(
            (x) => (x.presentation || "case-study") === presentation,
          )}
          label={(x) => x.title}
          onChange={(items) => {
            const portfolio = [
              ...p.portfolio.filter(
                (x) => (x.presentation || "case-study") !== presentation,
              ),
              ...items,
            ];
            onChange({
              portfolio,
              technologyExperience: p.technologyExperience.map((t) => ({
                ...t,
                portfolioIds: t.portfolioIds.filter((id) =>
                  portfolio.some((x) => x.id === id),
                ),
              })),
            });
          }}
          create={() => ({
            id: `portfolio-${recordId()}`,
            title: "",
            description: "",
            kind: "demonstration",
            presentation,
            url: "",
          })}
          render={(x, set) => <WorkSampleFields value={x} onChange={set} />}
        />
      ))}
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
            <MultiSelect
              label="Tools & Technology"
              searchable
              allowCustom
              options={toolOptions}
              value={x.tools}
              onChange={(tools) => set({ tools })}
            />
          </>
        )}
      />
    </>
  );
}
export function ProfessionalSections({ profile: p, view = "overview" }: { profile: Profile; view?: "overview" | "work" | "experience" }) {
  const location = useLocation();
  const sectionLink = (tab: "work" | "experience", hash = "") => { const params = new URLSearchParams(location.search); params.set("tab", tab); return { pathname: location.pathname, search: `?${params}`, hash }; };
  return (
    <>
      {view !== "experience" && <div className={view === "overview" ? "profile-portfolio-overview" : undefined}><ProfilePortfolioLinks profile={p} /></div>}
      {view !== "experience" && p.portfolio.length > 0 && <div id="portfolio">
        <section className="detail-section">
          <h2>Selected Work</h2>
          <div className="profile-work-gallery">{p.portfolio.map((item) => (
            <article className="professional-entry profile-work-card" key={item.id} id={`work-${item.id}`}>
              <div className="work-sample-preview">{item.mediaId ? <WorkSampleMedia item={item} /> : <FileText size={40} aria-label="Work Sample" />}</div>
              <div className="profile-work-copy">
              <div className="profile-work-metadata"><Badge>
                {item.presentation === "sample" ? "Work Sample" : "Case Study"}
              </Badge>{" "}
              <Badge>{enumLabel(item.kind || "other")}</Badge></div>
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
                  <WorkSampleLink item={item} />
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
              </div>
            </article>
          ))}</div>
        </section>
      </div>}
      {view === "work" && p.shippedWork.length > 0 && (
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
      {view === "experience" && p.aiWorkflow.length > 0 && <details className="profile-additional-preferences"><summary>AI Working Preferences</summary><ul>{p.aiWorkflow.map((preference, index) => <li key={index}>{preference}</li>)}</ul></details>}
      {view !== "work" && p.professionalExperience.length > 0 && (
        <section className={`detail-section profile-professional-history ${view === "overview" ? "profile-overview-experience" : ""}`}>
          <div className="section-heading">
            <h2>Professional Experience</h2>
            {view === "overview" ? <Link className="text-link small" to={sectionLink("experience")}>View Experience</Link> : <Badge>Self-Reported</Badge>}
          </div>
          {p.professionalExperience.map((x) => (
            <article className="professional-entry" key={x.id}>
              <h3>{x.role}</h3>
              <strong>{x.organization}</strong>
              <p className="small muted">
                {x.startDate} — {x.current ? "Present" : x.endDate}
              </p>
              {view === "experience" && <p>{x.accomplishments}</p>}
              <details>
                <summary>{view === "overview" ? "Role Details" : "Responsibilities"}</summary>
                {view === "overview" && x.accomplishments && <p>{x.accomplishments}</p>}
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
      {view === "overview" && p.technologyExperience.length > 0 && <section className="detail-section profile-technology-summary"><div className="section-heading"><h2>Technology Experience</h2><Link className="text-link small" to={sectionLink("experience")}>View Details</Link></div><Tags items={p.technologyExperience.map(item => item.name)} /></section>}
      {view === "experience" && p.technologyExperience.length > 0 && (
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
                    <Link className="text-link small" to={sectionLink("work", `#work-${encodeURIComponent(id)}`)} key={id}>
                      {p.portfolio.find((x) => x.id === id)?.title ||
                        "Work Example"}
                      <ArrowUpRight size={13} />
                    </Link>
                  ))}
                </div>
              )}
            </article>
          ))}
        </section>
      )}
      {view === "experience" && p.education.length > 0 && (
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
      {view === "experience" && p.openness.length > 0 && (
        <section className="detail-section">
          <PreferenceSummary profile={p} full />
        </section>
      )}
    </>
  );
}

export function WorkSampleFields({
  value: x,
  onChange: set,
}: {
  value: PortfolioItem;
  onChange: (change: Partial<PortfolioItem>) => void;
}) {
  return (
    <>
      <Field
        label={x.presentation === "sample" ? "Work Title" : "Case Study Title"}
        required
      >
        <input
          value={x.title}
          maxLength={200}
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
      <Field
        label={
          x.presentation === "sample" ? "Description" : "Contribution & Result"
        }
        required
      >
        <textarea
          rows={3}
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
      <UploadField
        destinationKey={`profile-work:${x.id}`}
        imageOnly
        label="Add Work Image"
        onStored={(mediaId) => set({ mediaId })}
      />
      {x.mediaId && <WorkSampleMedia item={x} />}
      <details>
        <summary>AI Contributions & Review</summary>
        <Field label="What AI Handled">
          <textarea
            value={x.aiContribution || ""}
            onChange={(e) => set({ aiContribution: e.target.value })}
          />
        </Field>
        <Field label="What I Handled">
          <textarea
            value={x.humanContribution || ""}
            onChange={(e) => set({ humanContribution: e.target.value })}
          />
        </Field>
        <Field label="Review & Corrections">
          <textarea
            value={x.review || ""}
            onChange={(e) => set({ review: e.target.value })}
          />
        </Field>
      </details>
    </>
  );
}

function ProfilePortfolioLinks({ profile: p }: { profile: Profile }) {
  const state = useExpansion(`portfolio:destination:${p.id}:public`, () => portfolioDestination.resolve(p.id));
  const destination = state.data;
  if ((!destination || destination.mode === "profile") && !state.error) return null;
  return (
    <section className="detail-section">
      <h2>Portfolio</h2>
      <div className="actions">
        {destination?.mode === "external" && (
          <a
            className="text-link"
            href={destination.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Visit Portfolio <ArrowUpRight size={15} />
          </a>
        )}
        {destination?.mode === "foundry" && (
          <Link className="text-link" to={destination.url}>
            Foundry Portfolio
          </Link>
        )}
      </div>
      <ErrorBox error={state.error} variant="inline" retry={() => void state.refresh()} />
    </section>
  );
}

function WorkSampleLink({ item }: { item: PortfolioItem }) {
  const { data } = useApp();
  const image = data.media.find(media => media.id === item.mediaId)?.mime.startsWith("image/");
  return <MediaLink mediaId={item.mediaId!} label={image ? "Open Image" : "Open Attachment"} />;
}

export function WorkSampleMedia({ item }: { item: PortfolioItem }) {
  const { data: base } = useApp();
  const related = useRelatedData({ mediaIds: item.mediaId }, !!item.mediaId && !base.media.some(media => media.id === item.mediaId));
  const data = mergeView(base, related.data);
  if (!item.mediaId) return null;
  const media = data.media.find(m => m.id === item.mediaId);
  if (!media) return related.error ? <ErrorBox error={related.error} retry={() => void related.refresh()} /> : <span className="work-sample-image" role="status" aria-busy={related.loading || !related.data}>{related.loading || !related.data ? "Loading preview…" : "Preview unavailable"}</span>;
  return media.mime.startsWith("image/") ? (
    <MediaImage
      mediaId={item.mediaId}
      media={data.media.find(media => media.id === item.mediaId)}
      alt={item.title}
      className="work-sample-image"
    />
  ) : (
    <MediaLink mediaId={item.mediaId} label="Open Attachment" />
  );
}
