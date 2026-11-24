import { useId, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus } from "@phosphor-icons/react";
import { toolOptions } from "../domain/profile-options";
import type {
  EducationRecord,
  PortfolioItem,
  ProfessionalExperience,
  Profile,
  ShippedWork,
  TechnologyExperience
} from "../domain/models";
import { enumLabel, PROFICIENCIES } from "../domain/labels";
import { Field } from "./ui";
import { MultiSelect } from "./ProfileMultiSelect";
import { WorkSampleFields } from "./ProfileWorkSamples";
import { Link } from "./ApplicationNavigation";
function OrderedRecords<T extends { id: string }>({
  title,
  items,
  label,
  metadata,
  onChange,
  create,
  render,
  optional = false,
  hint
}: {
  title: string;
  /** Empty optional sections collapse to one row with an Add button. */
  optional?: boolean;
  hint?: string;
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
  const singular =
    title === "Technology Experience"
      ? "Tool or Technology"
      : title === "Professional Experience"
        ? "Position"
        : title === "Shipped Work"
          ? "Release"
          : title === "Education & Training"
            ? "Education or Training"
            : title === "Work Samples"
              ? "Work Sample"
              : "Case Study";
  const add = () => {
    const next = create();
    onChange([...items, next]);
    setOpenId(next.id);
  };
  if (optional && !items.length)
    return (
      <section className="profile-record-section profile-record-compact">
        <div>
          <strong>
            {title} <span className="record-count">(0)</span>
          </strong>
          {hint && <span className="muted small">{hint}</span>}
        </div>
        <button type="button" className="button subtle small" onClick={add}>
          + Add
        </button>
      </section>
    );
  return (
    <section className="profile-record-section">
      <h2>
        {title} <span className="record-count">({items.length})</span>
      </h2>
      {!items.length && (
        <p className="muted record-empty">
          {title === "Professional Experience"
            ? "Add relevant employment, freelance or other professional experience. This is optional."
            : title === "Education & Training"
              ? "Add education, courses or training you would like to share. This is optional."
              : `Add ${singular.toLowerCase()} details to help people understand your work.`}
        </p>
      )}
      {items.length > 0 && (
        <div className="profile-record-list">
          {items.map((item, index) => {
            const expanded = openId === item.id;
            const name = label(item) || `New ${singular}`;
            const panelId = `${id}-${item.id}`;
            return (
              <article className={`profile-record${expanded ? " is-expanded" : ""}`} key={item.id}>
                <div className="profile-record-row">
                  <div className="profile-record-identity">
                    <strong>{name}</strong>
                    {metadata && <span className="muted small">{metadata(item)}</span>}
                  </div>
                  <button
                    className="button subtle small"
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    onClick={() => setOpenId(expanded ? undefined : item.id)}
                  >
                    {expanded ? "Done" : "Edit"}
                  </button>
                  <button
                    className="button subtle small"
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() => {
                      onChange(items.filter(value => value.id !== item.id));
                      if (expanded) setOpenId(undefined);
                    }}
                  >
                    Remove
                  </button>
                </div>
                {expanded && (
                  <div className="profile-record-fields" id={panelId}>
                    <div className="record-actions">
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={`Move ${name} Up`}
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp size={17} />
                      </button>
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={`Move ${name} Down`}
                        disabled={index === items.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown size={17} />
                      </button>
                    </div>
                    {render(item, patch =>
                      onChange(
                        items.map(value => (value.id === item.id ? { ...value, ...patch } : value))
                      )
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
      <button
        type="button"
        className="button subtle"
        onClick={add}
      >
        <Plus size={16} />
        Add {singular}
      </button>
    </section>
  );
}
export function ProfessionalEditor({
  value,
  onChange,
  section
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
        Add tools you use and link examples. Employment and training are optional.
      </p>
      <OrderedRecords<TechnologyExperience>
        title="Technology Experience"
        optional
        hint="Optional detailed notes on the tools you use, with linked examples."
        items={p.technologyExperience}
        label={x => x.name}
        metadata={x =>
          `${enumLabel(x.proficiency)} · ${x.portfolioIds.length} work ${x.portfolioIds.length === 1 ? "link" : "links"}`
        }
        onChange={technologyExperience => onChange({ technologyExperience })}
        create={() => ({
          id: recordId(),
          name: "",
          kind: "ai-tool",
          startedAt: "",
          usage: "current",
          proficiency: "working",
          purpose: "",
          portfolioIds: []
        })}
        render={(x, set) => (
          <>
            <div className="form-row">
              <Field label="Tool or Technology" required>
                <input value={x.name} onChange={e => set({ name: e.target.value })} />
              </Field>
              <Field label="Experience Type">
                <select
                  value={x.kind}
                  onChange={e =>
                    set({
                      kind: e.target.value as TechnologyExperience["kind"]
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
                  onChange={e => set({ startedAt: e.target.value })}
                />
              </Field>
              <Field label="Active Months" hint="Optional; exclude time you were not using it.">
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={x.activeMonths ?? ""}
                  onChange={e =>
                    set({
                      activeMonths: e.target.value ? Number(e.target.value) : undefined
                    })
                  }
                />
              </Field>
            </div>
            <div className="form-row">
              <Field label="Usage">
                <select
                  value={x.usage}
                  onChange={e =>
                    set({
                      usage: e.target.value as TechnologyExperience["usage"]
                    })
                  }
                >
                  {["current", "recent", "past"].map(v => (
                    <option key={v} value={v}>
                      {enumLabel(v)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Self-Assessed Proficiency"
                hint={PROFICIENCIES.find(([id]) => id === x.proficiency)?.[2]}
              >
                <select
                  value={x.proficiency}
                  onChange={e =>
                    set({
                      proficiency: e.target.value as TechnologyExperience["proficiency"]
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
                onChange={e => set({ purpose: e.target.value })}
              />
            </Field>
            <MultiSelect
              label="Relevant Work Examples"
              options={p.portfolio.map(item => ({
                value: item.id,
                label: item.title
              }))}
              value={x.portfolioIds}
              onChange={portfolioIds => set({ portfolioIds })}
            />
          </>
        )}
      />
      <section>
        <OrderedRecords<ProfessionalExperience>
          title="Professional Experience"
          optional
          hint="Optional. Employment, freelance or other professional work."
          items={p.professionalExperience}
          label={x => x.role}
          onChange={professionalExperience => onChange({ professionalExperience })}
          create={() => ({
            id: recordId(),
            role: "",
            organization: "",
            startDate: "",
            current: true,
            responsibilities: "",
            accomplishments: ""
          })}
          render={(x, set) => (
            <>
              <Field label="Role" required>
                <input value={x.role} onChange={e => set({ role: e.target.value })} />
              </Field>
              <Field label="Organization, Studio or Independent Work" required>
                <input
                  value={x.organization}
                  onChange={e => set({ organization: e.target.value })}
                />
              </Field>
              <div className="form-row">
                <Field label="Start Date" required>
                  <input
                    type="month"
                    value={x.startDate}
                    onChange={e => set({ startDate: e.target.value })}
                  />
                </Field>
                {!x.current && (
                  <Field label="End Date" required>
                    <input
                      type="month"
                      value={x.endDate || ""}
                      onChange={e => set({ endDate: e.target.value })}
                    />
                  </Field>
                )}
              </div>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={x.current}
                  onChange={e => set({ current: e.target.checked, endDate: undefined })}
                />
                <span>Current Position</span>
              </label>
              <Field label="Responsibilities" required>
                <textarea
                  rows={3}
                  value={x.responsibilities}
                  onChange={e => set({ responsibilities: e.target.value })}
                />
              </Field>
              <Field label="Specific Accomplishments or Contributions" required>
                <textarea
                  rows={3}
                  value={x.accomplishments}
                  onChange={e => set({ accomplishments: e.target.value })}
                />
              </Field>
              <Field label="Supporting Link">
                <input value={x.url || ""} onChange={e => set({ url: e.target.value })} />
              </Field>
            </>
          )}
        />
      </section>
      <section>
        <OrderedRecords<EducationRecord>
          title="Education & Training"
          optional
          hint="Optional. Education, courses or training you want to share."
          items={p.education}
          label={x => x.title}
          onChange={education => onChange({ education })}
          create={() => ({
            id: recordId(),
            kind: "independent-study",
            title: "",
            provider: "",
            startDate: ""
          })}
          render={(x, set) => (
            <>
              <Field label="Education Type">
                <select
                  value={x.kind}
                  onChange={e => set({ kind: e.target.value as EducationRecord["kind"] })}
                >
                  {["education", "certification", "course", "independent-study"].map(v => (
                    <option key={v} value={v}>
                      {enumLabel(v)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Title" required>
                <input value={x.title} onChange={e => set({ title: e.target.value })} />
              </Field>
              <Field label="Provider or Institution" required>
                <input value={x.provider} onChange={e => set({ provider: e.target.value })} />
              </Field>
              <div className="form-row">
                <Field label="Start Date" required>
                  <input
                    type="month"
                    value={x.startDate}
                    onChange={e => set({ startDate: e.target.value })}
                  />
                </Field>
                <Field label="End Date">
                  <input
                    type="month"
                    value={x.endDate || ""}
                    onChange={e => set({ endDate: e.target.value })}
                  />
                </Field>
              </div>
              <Field label="Supporting Link">
                <input value={x.url || ""} onChange={e => set({ url: e.target.value })} />
              </Field>
            </>
          )}
        />
      </section>
    </>
  ) : (
    <>
      <section className="record-group operational-section profile-quiet-panel">
        <h2>Public Portfolio Page</h2>
        <p className="muted small">
          Customize your standalone portfolio link, layout theme, and featured work.
        </p>
        <div className="actions">
          <Link className="button subtle" to="/workspace/publishing">
            Configure Portfolio
          </Link>
        </div>
      </section>
      {(["sample", "case-study"] as const).map(presentation => (
        <OrderedRecords<PortfolioItem>
          key={presentation}
          title={presentation === "sample" ? "Work Samples" : "Case Studies"}
          optional={presentation === "case-study"}
          hint={
            presentation === "case-study"
              ? "Optional. A longer write-up of one project."
              : undefined
          }
          items={p.portfolio.filter(x => (x.presentation || "case-study") === presentation)}
          label={x => x.title}
          onChange={items => {
            const portfolio = [
              ...p.portfolio.filter(x => (x.presentation || "case-study") !== presentation),
              ...items
            ];
            onChange({
              portfolio,
              technologyExperience: p.technologyExperience.map(t => ({
                ...t,
                portfolioIds: t.portfolioIds.filter(id => portfolio.some(x => x.id === id))
              }))
            });
          }}
          create={() => ({
            id: `portfolio-${recordId()}`,
            title: "",
            description: "",
            kind: "demonstration",
            presentation,
            url: ""
          })}
          render={(x, set) => <WorkSampleFields value={x} onChange={set} />}
        />
      ))}
      <OrderedRecords<ShippedWork>
        title="Shipped Work"
        optional
        hint="Optional. Released apps, games and other shipped work."
        items={p.shippedWork}
        label={x => x.title}
        onChange={shippedWork => onChange({ shippedWork })}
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
          tools: []
        })}
        render={(x, set) => (
          <>
            <Field label="Release Title" required>
              <input value={x.title} onChange={e => set({ title: e.target.value })} />
            </Field>
            <div className="form-row">
              <Field label="Release Type">
                <select
                  value={x.kind}
                  onChange={e => set({ kind: e.target.value as ShippedWork["kind"] })}
                >
                  {["game", "application", "plugin", "library", "website", "other"].map(v => (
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
                  onChange={e => set({ releasedAt: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Platform" required>
              <input value={x.platforms} onChange={e => set({ platforms: e.target.value })} />
            </Field>
            <Field label="Release, Store, Repository or Demo Link" required>
              <input value={x.url} onChange={e => set({ url: e.target.value })} />
            </Field>
            <Field label="Project Size">
              <select
                value={x.collaboration}
                onChange={e =>
                  set({
                    collaboration: e.target.value as ShippedWork["collaboration"]
                  })
                }
              >
                <option value="solo">Solo Project</option>
                <option value="team">Team Project</option>
              </select>
            </Field>
            <Field label="My Role" required>
              <input value={x.role} onChange={e => set({ role: e.target.value })} />
            </Field>
            <Field label="My Contribution" required>
              <textarea
                rows={4}
                value={x.contribution}
                onChange={e => set({ contribution: e.target.value })}
              />
            </Field>
            <MultiSelect
              label="Tools & Technology"
              searchable
              allowCustom
              options={toolOptions}
              value={x.tools}
              onChange={tools => set({ tools })}
            />
          </>
        )}
      />
    </>
  );
}
