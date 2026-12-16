import type { FieldDefinition } from "../../components/CommunityFields";
import { label, MoneyInput } from "../../components/ExpansionUI";
import { FoundryRichTextEditor } from "../../components/FoundryRichTextEditor";
import { PageNavigation } from "../../components/PageNavigation";
import { SellerNetPreview } from "../../components/SellerNetPreview";
import { Field } from "../../components/ui";
import { resourceHints } from "../../domain/editor-guidance";
import { resourceFormats } from "../../domain/learning";
import {
  RESOURCE_LIST_MAX_ITEMS,
  RESOURCE_LIST_MAX_LINE_CHARS,
  RESOURCE_SOURCES_MAX_ITEMS
} from "../../domain/resource-validation";
import { ComplexFieldRenderer, isComplexField } from "./ComplexFieldRenderers";
import { inputValue, moneyValue, stringValues, textValue } from "./helpers";
import type { CommunityEditorController } from "./useCommunityEditor";

export function FieldRenderer({
  field: f,
  editor
}: {
  field: FieldDefinition;
  editor: CommunityEditorController;
}) {
  const {
    kind,
    person,
    form,
    fieldErrors,
    challenge,
    materialEditor,
    sellerTerms,
    task,
    account,
    resources,
    setResourcePage,
    optionsState,
    setOptionsPage,
    related,
    app,
    ownedProjects,
    projects,
    publicationRequired,
    update
  } = editor;

  const value = form?.[f.key];
  const error = Object.entries(fieldErrors).find(
    ([path]) => path === f.key || path.startsWith(f.key + ".")
  )?.[1];

  if (isComplexField(kind, f, person.portfolio.length)) {
    return <ComplexFieldRenderer field={f} editor={editor} value={value} error={error} />;
  }

  const selectOptions: {
    value: string;
    label: string;
    disabled?: boolean;
  }[] =
    kind === "resources" && f.key === "format"
      ? resourceFormats(textValue(form?.format))
      : (f.options || []).map(option => ({
          value: option,
          label: label(option)
        }));

  let options: { value: string; label: string }[] = [];
  if (f.type === "tax-classification") {
    options = (account.data?.taxCodeOptions || [])
      .filter(option => kind === "support" || option.id !== "txcd_90000001")
      .map(option => ({ value: option.id, label: option.label }));
    if (typeof value === "string" && value && !options.some(option => option.value === value))
      options.push({ value, label: value });
  }
  if (f.type === "project") options = projects.map(p => ({ value: p.id, label: p.name }));
  if (f.type === "milestone")
    options = app.milestones
      .filter(m => m.projectId === form?.projectId)
      .map(m => ({ value: m.id, label: m.title }));
  if (f.type === "role")
    options = app.roles
      .filter(r => r.projectId === form?.projectId)
      .map(r => ({ value: r.id, label: r.title }));
  if (f.type === "resource")
    options = (resources.data?.items || [])
      .filter(
        r =>
          f.key !== "resourceId" ||
          kind !== "submissions" ||
          (r.kind === "example" && !!r.objectives.length)
      )
      .map(r => ({ value: r.id, label: r.title }));
  if (f.type === "portfolio")
    options = person.portfolio.map(p => ({ value: p.id, label: p.title }));
  if (f.key === "inventoryId")
    options = (related.data?.records.inventory || []).map(r => ({
      value: r.id,
      label: `${r.title} · ${"$" + (r.unitPrice / 100).toFixed(2)} / ${label(r.billing)}`
    }));
  if (f.key === "offerId")
    options = app.offers
      .filter(
        o =>
          o.status === "accepted" &&
          o.revisions.some(
            r => r.revision === o.acceptedRevision && r.compensation.kinds.includes("cash")
          ) &&
          (o.senderId === person.id || o.recipientId === person.id)
      )
      .map(o => ({
        value: o.id,
        label: app.roles.find(r => r.id === o.roleId)?.title || "Accepted Offer"
      }));
  if (f.key === "sessionId")
    options = (related.data?.records.sessions || []).map(r => ({
      value: r.id,
      label: r.title
    }));
  if (f.key === "targetId")
    options =
      form?.targetKind === "project"
        ? ownedProjects.map(p => ({ value: p.id, label: p.name }))
        : form?.targetKind === "product"
          ? (related.data?.records.products || []).map(p => ({
              value: p.id,
              label: p.title
            }))
          : (related.data?.records.portfolios || []).map(p => ({
              value: p.id,
              label: p.title
            }));

  return (
    <Field
      required={!!publicationRequired(f.key)}
      name={f.key}
      error={error}
      hint={
        kind === "resources" && f.key === "format" && form?.format === "video"
          ? "Add the video URL under Source Links. Videos open on the linked site; files are available as downloads."
          : options.length === 0 && f.key === "offerId"
            ? "Choose an accepted cash offer."
            : related.data && options.length === 0 && f.key === "inventoryId"
              ? "No promotion placements are available."
              : challenge && f.key === "access"
                ? "Free access or a one-time purchase."
                : resourceHints[f.key]
      }
      label={
        f.type === "date"
          ? f.label.replace("(UTC)", `(${Intl.DateTimeFormat().resolvedOptions().timeZone})`)
          : f.label.replace("(Cents)", "(USD)").replace("(Cents Per Unit)", "(USD Per Unit)")
      }
    >
      {f.type === "tax-classification" ||
      options.length ||
      ["project", "person", "milestone", "role", "resource", "portfolio"].includes(
        f.type || ""
      ) ||
      ["inventoryId", "targetId", "offerId", "sessionId"].includes(f.key) ? (
        <select value={inputValue(value)} onChange={e => update(f.key, e.target.value)}>
          <option value="">Select…</option>
          {options.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : f.type === "select" ? (
        <select
          value={inputValue(value) || f.options?.[0]}
          onChange={e => update(f.key, e.target.value)}
        >
          {selectOptions.map(option => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
      ) : f.type === "area" ? (
        <FoundryRichTextEditor
          value={textValue(value)}
          onChange={nextValue => update(f.key, nextValue)}
          disabled={materialEditor && task.pending}
        />
      ) : f.type === "list" ? (
        (() => {
          const lines = stringValues(value);
          const count = lines.filter(line => line.trim()).length;
          const isSources = f.key === "sources";
          const maxItems = isSources ? RESOURCE_SOURCES_MAX_ITEMS : RESOURCE_LIST_MAX_ITEMS;
          const overLines = isSources
            ? []
            : lines
                .map((line, idx) => ({ line: idx + 1, len: line.trim().length }))
                .filter(entry => entry.len > RESOURCE_LIST_MAX_LINE_CHARS);
          return (
            <>
              <textarea
                rows={3}
                value={lines.join("\n")}
                onChange={event => update(f.key, event.target.value.split("\n"))}
                aria-description={
                  isSources
                    ? `One URL per line, up to ${maxItems} links`
                    : `One item per line, up to ${maxItems} items and ${RESOURCE_LIST_MAX_LINE_CHARS} characters per line`
                }
              />
              <span
                className={
                  !error && (count > maxItems || overLines.length > 0)
                    ? "small field-error"
                    : "small muted"
                }
              >
                {isSources
                  ? `${count} / ${maxItems} links`
                  : !error && overLines.length > 0
                    ? `Line ${overLines[0].line} is ${overLines[0].len} / ${RESOURCE_LIST_MAX_LINE_CHARS} characters`
                    : `${count} / ${maxItems} items`}
              </span>
            </>
          );
        })()
      ) : f.type === "boolean" ? (
        <input
          type="checkbox"
          checked={!!value}
          onChange={e => update(f.key, e.target.checked)}
        />
      ) : f.type === "money" ? (
        <>
          <MoneyInput value={moneyValue(value)} onChange={v => update(f.key, v)} />
          {f.key === "price" && (
            <SellerNetPreview
              priceLabel={kind === "sessions" && !challenge ? "Price per place" : "Price"}
              price={moneyValue(value)?.amount || 0}
              terms={sellerTerms}
            />
          )}
        </>
      ) : ["budget", "target", "unitPrice"].includes(f.key) ? (
        <MoneyInput
          value={typeof value === "number" ? { amount: value, currency: "usd" } : undefined}
          onChange={v => update(f.key, v.amount)}
        />
      ) : f.type === "date" ? (
        <input
          type="datetime-local"
          value={
            inputValue(value)
              ? new Date(
                  new Date(inputValue(value)).getTime() -
                    new Date(inputValue(value)).getTimezoneOffset() * 60000
                )
                  .toISOString()
                  .slice(0, 16)
              : ""
          }
          onChange={e =>
            update(f.key, e.target.value ? new Date(e.target.value).toISOString() : "")
          }
        />
      ) : (
        <input
          type={f.type === "number" ? "number" : f.type === "url" ? "url" : "text"}
          value={inputValue(value)}
          min={f.type === "number" ? 0 : undefined}
          step={f.type === "number" ? 1 : undefined}
          onChange={e =>
            update(
              f.key,
              f.type === "number"
                ? e.target.value
                  ? Number(e.target.value)
                  : undefined
                : e.target.value
            )
          }
        />
      )}
      {f.type === "resource" && resources.data && (
        <PageNavigation
          {...resources.data}
          pending={resources.loading}
          onPage={setResourcePage}
          label="Resource Choices"
        />
      )}
      {f.type === "project" && optionsState.data?.pages.projects && (
        <PageNavigation
          {...optionsState.data.pages.projects}
          pending={optionsState.loading}
          onPage={setOptionsPage}
          label="Project Choices"
        />
      )}
    </Field>
  );
}
