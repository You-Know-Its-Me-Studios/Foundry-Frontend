import { ArrowRight } from "@/components/icons";
import { Link } from "../../components/ApplicationNavigation";
import { AssetActionRail } from "../../components/AssetActionRail";
import { label, recordPath } from "../../components/ExpansionUI";
import { ListingImageManager, listingImageIds } from "../../components/ListingImages";
import { searchSummary } from "../../components/LiveControls";
import { PageNavigation } from "../../components/PageNavigation";
import { SellingRequirementsPrompt } from "../../components/SellingRequirements";
import { LoadingIcon } from "../../components/loading/Loaders";
import { Badge, ErrorBox, Field } from "../../components/ui";
import { editorGuidance } from "../../domain/editor-guidance";
import { RESOURCE_TYPES } from "../../domain/learning";
import { formatFieldErrorTitle, moneyValue, stringValues, textValue } from "./helpers";
import type { CommunityEditorController } from "./useCommunityEditor";

export function CommunityEditorRail({ editor }: { editor: CommunityEditorController }) {
  const {
    kind,
    id,
    form,
    state,
    notice,
    dirty,
    challenge,
    materialEditor,
    task,
    publishing,
    editorForm,
    save
  } = editor;

  if (!form) return null;

  return (
    <AssetActionRail
      eyebrow={challenge ? "Challenge" : label(kind)}
      ariaLabel="Asset summary and actions"
      status={
        <Badge tone={state.data?.state === "published" ? "active" : "neutral"}>
          {state.data ? label(state.data.state) : "Draft"}
        </Badge>
      }
      statusNote={
        notice ? (
          <span role="status">{notice}</span>
        ) : (
          <span role="status">
            {dirty.current ? "Unsaved changes" : id === "new" ? "New draft" : "Saved"}
          </span>
        )
      }
      summary={[
        ...(!["alerts", "engagements"].includes(kind)
          ? [{ label: "Visibility", value: label(textValue(form.visibility) || "public") }]
          : []),
        ...(form.kind && typeof form.kind === "string"
          ? [{ label: "Type", value: label(form.kind) }]
          : []),
        ...(materialEditor
          ? [
              {
                label: "Access",
                value:
                  form.access === "paid"
                    ? `$${((Number(moneyValue(form.price)?.amount) || 0) / 100).toFixed(2)}`
                    : form.access === "plus"
                      ? "Suite Included"
                      : "Free"
              }
            ]
          : []),
        ...(["resources", "sessions", "products"].includes(kind)
          ? [{ label: "Images", value: String(listingImageIds(form).length) }]
          : [])
      ]}
      actions={
        <>
          <button
            type="button"
            className="button"
            disabled={task.pending || publishing}
            onClick={() => {
              if (!materialEditor && editorForm.current && !editorForm.current.reportValidity())
                return;
              void task.run(() => save(true), "Published");
            }}
          >
            {publishing ? (
              <>
                <LoadingIcon size={16} />
                Publishing…
              </>
            ) : (
              <>
                {kind === "sessions" && form?.kind === "challenge"
                  ? "Publish Challenge"
                  : editorGuidance[kind]?.action || "Publish"}
                <ArrowRight size={16} aria-hidden="true" />
              </>
            )}
          </button>
          <button
            form="community-editor-form"
            className="button subtle"
            disabled={task.pending || publishing}
          >
            {task.pending && !publishing && <LoadingIcon size={16} />}
            {task.pending && !publishing
              ? "Saving…"
              : id === "new"
                ? "Save Draft"
                : "Save Changes"}
          </button>
          {id !== "new" && (
            <Link
              className="button subtle"
              to={recordPath(kind, id, challenge ? "challenge" : undefined)}
            >
              Preview
            </Link>
          )}
        </>
      }
    />
  );
}

export function CommunityEditorChoicesBar({ editor }: { editor: CommunityEditorController }) {
  const {
    related,
    setRelatedPages,
    optionsState,
    setOptionsPage,
    resources,
    setResourcePage
  } = editor;

  return (
    <>
      <ErrorBox error={related.error} />
      {related.error && (
        <button className="text-link" onClick={() => void related.refresh()}>
          Retry Related Choices
        </button>
      )}
      {related.data &&
        Object.entries(related.data.pages).map(([key, info]) => (
          <section key={key}>
            <p className="muted">{label(key)}</p>
            <PageNavigation
              {...info}
              pending={related.loading}
              onPage={value => setRelatedPages(previous => ({ ...previous, [key]: value }))}
              label={`${label(key)} Choices`}
            />
          </section>
        ))}
      {optionsState.data?.pages.offers && (
        <PageNavigation
          {...optionsState.data.pages.offers}
          pending={optionsState.loading}
          onPage={setOptionsPage}
          label="Accepted Offer Choices"
        />
      )}
      <ErrorBox error={resources.error} />
      {resources.error && (
        <button className="text-link" onClick={() => void resources.refresh()}>
          Retry Resource Choices
        </button>
      )}
      {resources.data && (
        <PageNavigation
          {...resources.data}
          pending={resources.loading}
          onPage={setResourcePage}
          label="Resource Choices"
        />
      )}
      <ErrorBox error={optionsState.error} />
      {optionsState.error && (
        <button className="text-link" onClick={() => void optionsState.refresh()}>
          Retry Project Options
        </button>
      )}
    </>
  );
}

export function CommunityEditorIntroPanels({ editor }: { editor: CommunityEditorController }) {
  const {
    kind,
    form,
    fieldErrors,
    materialEditor,
    account,
    app,
    thumbnailUpload,
    update
  } = editor;

  if (!form) return null;

  return (
    <>
      {materialEditor && (
        <p className="hint">
          Fields marked * are required to publish. You can save an incomplete draft.
        </p>
      )}
      {kind === "resources" && (
        <fieldset
          className={`panel resource-type-fieldset${fieldErrors.kind ? " editor-fieldset-invalid" : ""}`}
          data-field="kind"
        >
          <legend>Resource Type</legend>
          <div className="resource-type-options">
            {RESOURCE_TYPES.map(option => (
              <label key={option.value} className={form.kind === option.value ? "selected" : ""}>
                <input
                  type="radio"
                  name="resource-type"
                  value={option.value}
                  aria-label={option.label}
                  checked={form.kind === option.value}
                  onChange={() => update("kind", option.value)}
                />
                <span>
                  <strong>{option.label}</strong>
                  <span>{option.description}</span>
                </span>
              </label>
            ))}
          </div>
          {fieldErrors.kind && <p className="field-error">{fieldErrors.kind}</p>}
        </fieldset>
      )}
      <section
        className={`panel${["title", "summary", "visibility"].some(key => fieldErrors[key]) ? " resource-panel-invalid" : ""}`}
      >
        <Field
          name="title"
          error={fieldErrors.title}
          label={kind === "alerts" ? "Alert Name" : "Title"}
          required
        >
          <input
            required={!materialEditor}
            maxLength={180}
            value={textValue(form.title)}
            onChange={e => update("title", e.target.value)}
          />
        </Field>
        {kind !== "alerts" && (
          <Field label="Summary" required name="summary" error={fieldErrors.summary}>
            <textarea
              rows={3}
              maxLength={2000}
              value={textValue(form.summary)}
              onChange={e => update("summary", e.target.value)}
            />
          </Field>
        )}
        {!["alerts", "engagements"].includes(kind) && (
          <Field label="Visibility" name="visibility" error={fieldErrors.visibility}>
            <select
              value={textValue(form.visibility) || "public"}
              onChange={e => update("visibility", e.target.value)}
            >
              {["public", "members", "private"].map(v => (
                <option key={v} value={v}>
                  {label(v)}
                </option>
              ))}
            </select>
          </Field>
        )}
      </section>
      {kind === "alerts" && (
        <section className="panel">
          <h2>{form.kind === "people" ? "Creator Search" : "Project Search"}</h2>
          <div className="tags">
            {searchSummary(textValue(form.query)).length ? (
              searchSummary(textValue(form.query)).map(f => (
                <span key={`${f.key}:${f.value}`}>{f.label}</span>
              ))
            ) : (
              <span>All Public {form.kind === "people" ? "Profiles" : "Projects"}</span>
            )}
          </div>
          <Link
            className="text-link"
            to={`${form.kind === "people" ? "/people" : "/projects"}${textValue(form.query) ? "?" + textValue(form.query) : ""}`}
          >
            Edit Search Filters
          </Link>
          <Field label="Enable Matching Alert">
            <input
              type="checkbox"
              checked={!!form.enabled}
              onChange={e => update("enabled", e.target.checked)}
            />
          </Field>
          {account.data && !account.data.entitlements.matchingAlerts && (
            <p>
              Matching alerts are included with Creator Suite ($15/mo) and Foundry Complete.{" "}
              <Link to="/pricing?suite=suite-creator">View Creator Suite</Link>
            </p>
          )}
        </section>
      )}
      {kind === "engagements" && !!form.offerId && (
        <section className="panel">
          <dl className="compact-definition">
            <div>
              <dt>Buyer</dt>
              <dd>{app.profiles.find(p => p.id === form.buyerId)?.name}</dd>
            </div>
            <div>
              <dt>Contributor / Expert</dt>
              <dd>{app.profiles.find(p => p.id === form.sellerId)?.name}</dd>
            </div>
          </dl>
        </section>
      )}
      {["resources", "sessions", "engagements"].includes(kind) &&
        Number(moneyValue(form.price)?.amount) > 0 &&
        (kind !== "resources" || form.access === "paid") && (
          <section className="panel form-stack">
            <h2>Creator Payment Setup</h2>
            <p>
              The seller must finish payout setup before this paid offer can be published or
              accepted.
            </p>
            <Link className="text-link" to="/workspace/billing?tab=creator">
              Review Creator Payments in Billing & Usage
            </Link>
          </section>
        )}
      {["resources", "sessions", "products"].includes(kind) && (
        <fieldset
          className={`panel editor-fieldset${fieldErrors.thumbnailMediaId || fieldErrors.imageMediaIds ? " editor-fieldset-invalid" : ""}`}
          data-field={kind === "resources" ? "thumbnailMediaId" : "imageMediaIds"}
        >
          <legend>
            {kind === "resources" ? (
              <>
                Resource Thumbnail &amp; Images <span aria-hidden="true">*</span>
                <span className="sr-only"> (Required to publish)</span>
              </>
            ) : (
              "Listing Images"
            )}
          </legend>
          {kind === "resources" && (
            <p className="hint">
              A thumbnail is required to publish. You can save a draft without images.
            </p>
          )}
          <ListingImageManager
            ids={listingImageIds(form)}
            destinationKey={thumbnailUpload.current.key}
            thumbnail={kind === "resources"}
            error={fieldErrors.thumbnailMediaId || fieldErrors.imageMediaIds}
            onChange={imageMediaIds => update("imageMediaIds", imageMediaIds)}
          />
        </fieldset>
      )}
    </>
  );
}

export function CommunityEditorFooterPanels({ editor }: { editor: CommunityEditorController }) {
  const {
    kind,
    form,
    materialEditor,
    fieldErrors,
    definitions,
    challenge,
    setFocusPath,
    task,
    save
  } = editor;

  if (!form) return null;

  return (
    <>
      {kind === "resources" && (
        <section className="panel">
          <div className="small muted" style={{ marginBottom: 8, fontWeight: 600 }}>
            Preview Resource
          </div>
          <h2>{textValue(form.title) || "Untitled Resource"}</h2>
          <p>{textValue(form.summary)}</p>
          <ul>
            {stringValues(form.contents).map((v: string, i: number) => (
              <li key={i}>{v}</li>
            ))}
          </ul>
        </section>
      )}
      {materialEditor && Object.keys(fieldErrors).length > 0 ? (
        <div className="error-box resource-error-summary" role="alert" tabIndex={-1}>
          <strong>Check the highlighted fields.</strong>
          <ul>
            {Object.entries(fieldErrors).map(([path, message]) => (
              <li key={path}>
                <button type="button" className="text-link" onClick={() => setFocusPath(path)}>
                  {formatFieldErrorTitle(path, definitions, challenge)}
                </button>
                : {message}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ErrorBox error={task.error} />
      )}
      <SellingRequirementsPrompt error={task.error} retry={() => save(true)} />
    </>
  );
}
