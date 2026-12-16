import type React from "react";
import { Plus, Trash } from "@/components/icons";
import { DisciplineSelect } from "../../components/CollaborationFields";
import { OpportunityEditor } from "../../components/ProfileFeatures";
import { MultiSelect } from "../../components/ProfileMultiSelect";
import { CompensationEditor, TermsEditor } from "../../components/TermsEditor";
import { Field } from "../../components/ui";
import { roleDisciplines } from "../../domain/collaboration";
import { enumLabel } from "../../domain/labels";
import type { RolePreset } from "../../domain/live-ux";
import type { ProjectInput, RoleInput } from "../../domain/models";
import { skillOptions } from "../../domain/profile-options";
import { ensureDefaultOwnershipTerms, ROLE_PRESET_BUTTONS } from "./helpers";

interface ProjectRolesSectionProps {
  input: ProjectInput;
  recruiting: boolean;
  roles: RoleInput[];
  setRoles: React.Dispatch<React.SetStateAction<RoleInput[]>>;
  onChange: (patch: Partial<ProjectInput>) => void;
  onAddRole: (preset?: RolePreset) => void;
}

export function ProjectRolesSection({
  input,
  recruiting,
  roles,
  setRoles,
  onChange,
  onAddRole
}: ProjectRolesSectionProps) {
  return (
    <section className="project-editor-section">
      <div className="project-section-heading">
        <h2>Looking for Collaborators?</h2>
        <div className="project-mode-toggle" role="radiogroup" aria-label="Project Mode">
          <button
            type="button"
            role="radio"
            aria-checked={!recruiting}
            onClick={() => onChange({ recruitment: "closed" })}
          >
            Showcase Only
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={recruiting}
            onClick={() =>
              onChange({
                recruitment: "active",
                terms: ensureDefaultOwnershipTerms(input.terms)
              })
            }
          >
            Recruiting
          </button>
        </div>
      </div>
      {!recruiting ? (
        <p className="small muted">
          Your project appears as a showcase. Switch to Recruiting when you want people to apply.
        </p>
      ) : (
        <>
          <fieldset className="project-access-choice">
            <legend className="field-label">Who Can Join</legend>
            <label className="checkbox-label">
              <input
                type="radio"
                name="applicationAccess"
                checked={input.applicationAccess !== "invite-only"}
                onChange={() => onChange({ applicationAccess: "open-applications" })}
              />
              Accepting Applications
            </label>
            <label className="checkbox-label">
              <input
                type="radio"
                name="applicationAccess"
                checked={input.applicationAccess === "invite-only"}
                onChange={() => onChange({ applicationAccess: "invite-only" })}
              />
              Invite Only
            </label>
          </fieldset>
          <div className="project-roles" data-field="roles">
            <h3>
              Open Roles <span aria-hidden="true">*</span>
            </h3>
            <div className="actions" role="group" aria-label="Add an Open Role">
              {ROLE_PRESET_BUTTONS.map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  className="button subtle small"
                  onClick={() => onAddRole(preset)}
                >
                  {label}
                </button>
              ))}
              <button type="button" className="button subtle small" onClick={() => onAddRole()}>
                <Plus size={18} aria-hidden="true" />
                Start From Blank
              </button>
            </div>
            {roles.map((r, i) => (
              <section className="project-role-card" key={r.id}>
                <div className="project-role-card-head">
                  <span>{r.title || "Open Role"}</span>
                  <span className="small muted">
                    {r.compensation.kinds.map(enumLabel).join(", ") || "Compensation not set"}
                  </span>
                </div>
                <div className="project-role-fields">
                  <Field label="Role Title" required>
                    <input
                      value={r.title}
                      placeholder="e.g., Gameplay Programmer or 3D Environment Artist"
                      onChange={e =>
                        setRoles(roles.map((x, n) => (n === i ? { ...x, title: e.target.value } : x)))
                      }
                    />
                  </Field>
                  <CompensationEditor
                    value={r.compensation}
                    onChange={compensation =>
                      setRoles(roles.map((x, n) => (n === i ? { ...x, compensation } : x)))
                    }
                  />
                  <TermsEditor
                    full={false}
                    value={r.terms}
                    onChange={terms =>
                      setRoles(current => current.map((x, n) => (n === i ? { ...x, terms } : x)))
                    }
                  />
                  <div className="project-role-advanced">
                    <h4>Optional Role Details</h4>
                    <div className="project-role-fields" style={{ marginTop: 12 }}>
                      <DisciplineSelect
                        label="Disciplines"
                        collapsible={false}
                        value={roleDisciplines(r)}
                        onChange={disciplines =>
                          setRoles(
                            roles.map((x, n) =>
                              n === i
                                ? { ...x, disciplines, discipline: disciplines[0] || "" }
                                : x
                            )
                          )
                        }
                      />
                      <MultiSelect
                        label="Relevant Skills"
                        collapsible={false}
                        searchable
                        allowCustom
                        options={skillOptions}
                        value={r.skills}
                        onChange={skills =>
                          setRoles(roles.map((x, n) => (n === i ? { ...x, skills } : x)))
                        }
                      />
                      <Field label="Role Scope">
                        <textarea
                          rows={3}
                          value={r.description}
                          onChange={e =>
                            setRoles(
                              roles.map((x, n) =>
                                n === i ? { ...x, description: e.target.value } : x
                              )
                            )
                          }
                        />
                      </Field>
                      <Field label="Responsibilities">
                        <textarea
                          rows={3}
                          value={r.responsibilities}
                          onChange={e =>
                            setRoles(
                              roles.map((x, n) =>
                                n === i ? { ...x, responsibilities: e.target.value } : x
                              )
                            )
                          }
                        />
                      </Field>
                      <Field label="Expected Duration">
                        <input
                          value={r.terms.duration}
                          placeholder="e.g., 6 weeks"
                          onChange={e =>
                            setRoles(current =>
                              current.map((x, n) =>
                                n === i ? { ...x, terms: { ...x.terms, duration: e.target.value } } : x
                              )
                            )
                          }
                        />
                      </Field>
                      <Field label="Deliverables">
                        <textarea
                          rows={2}
                          value={r.terms.deliverables}
                          onChange={e =>
                            setRoles(current =>
                              current.map((x, n) =>
                                n === i
                                  ? { ...x, terms: { ...x.terms, deliverables: e.target.value } }
                                  : x
                              )
                            )
                          }
                        />
                      </Field>
                      <Field label="Relationship">
                        <select
                          value={r.relationship}
                          onChange={e =>
                            setRoles(
                              roles.map((x, n) =>
                                n === i
                                  ? {
                                      ...x,
                                      relationship: e.target.value as RoleInput["relationship"]
                                    }
                                  : x
                              )
                            )
                          }
                        >
                          {[
                            "cofounder",
                            "ongoing collaborator",
                            "contractor",
                            "scoped contributor"
                          ].map(s => (
                            <option value={s} key={s}>
                              {enumLabel(s)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <OpportunityEditor
                        value={r.opportunities}
                        onChange={opportunities =>
                          setRoles(roles.map((x, n) => (n === i ? { ...x, opportunities } : x)))
                        }
                      />
                      <TermsEditor
                        principlesOnly={true}
                        ownershipDefaults={input.terms}
                        ownershipOverride={r.ownershipOverride}
                        onOverrideChange={ownershipOverride =>
                          setRoles(current =>
                            current.map((role, n) =>
                              n === i ? { ...role, ownershipOverride } : role
                            )
                          )
                        }
                        value={r.terms}
                        onChange={terms =>
                          setRoles(current => current.map((x, n) => (n === i ? { ...x, terms } : x)))
                        }
                      />
                      <div className="form-row">
                        <Field label="Role Status">
                          <select
                            value={r.status}
                            onChange={e =>
                              setRoles(
                                roles.map((x, n) =>
                                  n === i
                                    ? { ...x, status: e.target.value as RoleInput["status"] }
                                    : x
                                )
                              )
                            }
                          >
                            <option value="open">Open</option>
                            <option value="closed">Closed</option>
                          </select>
                        </Field>
                        {input.recruitmentType !== "ongoing" && (
                          <Field label="Seats">
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={r.seats}
                              onChange={e =>
                                setRoles(
                                  roles.map((x, n) =>
                                    n === i ? { ...x, seats: Number(e.target.value) } : x
                                  )
                                )
                              }
                            />
                          </Field>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setRoles(roles.filter((_, n) => n !== i))}
                  >
                    <Trash size={16} /> Remove Role
                  </button>
                </div>
              </section>
            ))}
          </div>
          <Field
            label="Next Milestone (Optional)"
            name="nextMilestone"
            hint="For example: implement keyboard navigation for the inventory screen."
          >
            <textarea
              value={input.nextMilestone}
              rows={3}
              onChange={e => onChange({ nextMilestone: e.target.value })}
            />
          </Field>
          <section className="project-shared-terms">
            <h3>IP, Ownership &amp; Departure Terms</h3>
            <TermsEditor
              principlesOnly={true}
              value={{
                ...input.terms,
                deliverables: input.nextMilestone || input.terms.deliverables
              }}
              onChange={terms => onChange({ terms })}
            />
          </section>
        </>
      )}
    </section>
  );
}
