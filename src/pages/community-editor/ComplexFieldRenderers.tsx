import { DisciplineSelect } from "../../components/CollaborationFields";
import type { FieldDefinition } from "../../components/CommunityFields";
import { FoundryRichText } from "../../components/FoundryRichText";
import { Prerequisite } from "../../components/JourneyControls";
import { PersonSelect } from "../../components/PersonSelect";
import { categoryOptions } from "../../components/ProfileFeatures";
import { MultiSelect } from "../../components/ProfileMultiSelect";
import { ResourceLicense } from "../../components/ResourceLicense";
import { Field } from "../../components/ui";
import { resourceHints } from "../../domain/editor-guidance";
import type { CommunityKind } from "../../domain/expansion";
import { RESOURCE_LICENSES } from "../../domain/resource-licenses";
import { ArrayEditor } from "../CommunityArrayEditor";
import { stringValues, textValue } from "./helpers";
import type { CommunityEditorController } from "./useCommunityEditor";

export function isComplexField(
  kind: CommunityKind,
  f: FieldDefinition,
  portfolioLength: number
): boolean {
  return (
    (kind === "resources" && f.key === "license") ||
    ["learningIds", "resourceIds"].includes(f.key) ||
    f.key === "contributionIds" ||
    f.type === "person" ||
    f.type === "disciplines" ||
    f.type === "categories" ||
    f.type === "work" ||
    (f.type === "portfolio" && !portfolioLength) ||
    ["questions", "rubric", "files", "requirements"].includes(f.type || "")
  );
}

export function ComplexFieldRenderer({
  field: f,
  editor,
  value,
  error
}: {
  field: FieldDefinition;
  editor: CommunityEditorController;
  value: unknown;
  error?: string;
}) {
  const {
    kind,
    id,
    person,
    form,
    fieldErrors,
    resources,
    related,
    projects,
    editorPath,
    materialEditor,
    task,
    publicationRequired,
    update
  } = editor;

  if (kind === "resources" && f.key === "license") {
    return (
      <div>
        <Field
          label={f.label}
          name="license"
          error={error}
          hint="Choose a software license for code, or a Creative Commons license for creative material."
        >
          <select
            value={textValue(value)}
            onChange={event => update("license", event.target.value)}
          >
            <option value="">No license selected</option>
            {["Software", "Creative work"].map(family => (
              <optgroup key={family} label={family}>
                {RESOURCE_LICENSES.filter(license => license.family === family).map(license => (
                  <option key={license.id} value={license.id}>
                    {license.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>
        <ResourceLicense id={textValue(value)} />
        {!!textValue(form?.reuseTerms) && (
          <div className="resource-saved-terms">
            <h3>Previously Saved Reuse Terms</h3>
            <FoundryRichText text={textValue(form?.reuseTerms)} />
          </div>
        )}
      </div>
    );
  }

  if (["learningIds", "resourceIds"].includes(f.key)) {
    return (
      <MultiSelect
        label={f.key === "learningIds" ? "Onboarding Resources" : "Related Resources"}
        options={(resources.data?.items || [])
          .filter(r => r.state === "published")
          .map(r => ({ value: r.id, label: r.title }))}
        value={stringValues(value)}
        onChange={v => update(f.key, v)}
        searchable
      />
    );
  }

  if (f.key === "contributionIds") {
    return (
      <MultiSelect
        label="Project Credits"
        options={(related.data?.records.contributions || [])
          .filter(r => r.projectId === form?.projectId && r.state === "published")
          .map(r => ({ value: r.id, label: r.title }))}
        value={stringValues(value)}
        onChange={v => update(f.key, v)}
        searchable
      />
    );
  }

  if (f.type === "person") {
    return (
      <Field label={f.label}>
        <PersonSelect
          value={textValue(value)}
          onChange={next => update(f.key, next)}
          exclude={
            ["buyerId", "mentorId", "subjectId", "sellerId"].includes(f.key)
              ? undefined
              : person.id
          }
        />
      </Field>
    );
  }

  if (f.type === "disciplines") {
    return (
      <DisciplineSelect
        label={f.label}
        error={error}
        value={stringValues(value)}
        onChange={v => update(f.key, v)}
      />
    );
  }

  if (f.type === "categories") {
    return (
      <MultiSelect
        label={f.label}
        error={error}
        options={categoryOptions}
        value={stringValues(value)}
        onChange={v => update(f.key, v)}
        searchable
      />
    );
  }

  if (f.type === "work") {
    return (
      <MultiSelect
        label={f.label}
        error={error}
        options={projects.map(p => ({ value: p.id, label: p.name }))}
        value={stringValues(value)}
        onChange={v => update(f.key, v)}
        searchable
      />
    );
  }

  if (f.type === "portfolio" && !person.portfolio.length) {
    return (
      <Prerequisite
        title="Add a Work Sample"
        body="Add a work sample to your profile first."
        to={`/workspace/settings?tab=portfolio&returnTo=${encodeURIComponent(editorPath(id))}`}
        action="Add Work Sample"
      />
    );
  }

  if (["questions", "rubric", "files", "requirements"].includes(f.type || "")) {
    return (
      <div className="field array-field" data-field={f.key}>
        <h3>
          {f.label}
          {publicationRequired(f.key) && (
            <>
              <span aria-hidden="true"> *</span>
              <span className="sr-only"> (Required to publish)</span>
            </>
          )}
        </h3>
        {resourceHints[f.key] && <p className="small muted">{resourceHints[f.key]}</p>}
        {kind === "resources" && form?.format === "video" && f.key === "files" && (
          <p className="hint">Add a video link or upload a downloadable file.</p>
        )}
        <ArrayEditor
          type={f.type!}
          value={Array.isArray(value) ? (value as Parameters<typeof ArrayEditor>[0]["value"]) : []}
          onChange={v => update(f.key, v)}
          errors={fieldErrors}
          disabled={materialEditor && task.pending}
        />
        {fieldErrors[f.key] && <p className="field-error">{fieldErrors[f.key]}</p>}
      </div>
    );
  }

  return null;
}
