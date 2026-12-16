import { useParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { AssetEditorShell } from "../components/AssetActionRail";
import { communityFields } from "../components/CommunityFields";
import { DataState, label } from "../components/ExpansionUI";
import { Prerequisite } from "../components/JourneyControls";
import { FeatureGate } from "../components/MembershipTools";
import { PublishingOverlay } from "../components/loading/Loaders";
import { Confirm, Empty, PageHead, Unavailable } from "../components/ui";
import { editorGuidance } from "../domain/editor-guidance";
import { editorTitles } from "../domain/live-ux";
import {
  CommunityEditorChoicesBar,
  CommunityEditorFooterPanels,
  CommunityEditorIntroPanels,
  CommunityEditorRail
} from "./community-editor/CommunityEditorPanels";
import { FieldRenderer } from "./community-editor/FieldRenderer";
import { useCommunityEditor } from "./community-editor/useCommunityEditor";

export function CommunityEditor() {
  const { kind } = useParams();
  return kind === "alerts" ? (
    <FeatureGate feature="matching-alerts">
      <CommunityEditorContent />
    </FeatureGate>
  ) : (
    <CommunityEditorContent />
  );
}

function CommunityEditorContent() {
  const editor = useCommunityEditor();
  const {
    kind,
    id,
    params,
    task,
    editorForm,
    fieldErrors,
    publishing,
    editorSession,
    dirty,
    form,
    challenge,
    materialEditor,
    optionsState,
    back,
    backPath,
    editorPath,
    state,
    related,
    blocker,
    projects,
    save,
    publicationRequired,
    fields
  } = editor;

  if (!communityFields[kind]) return <Unavailable label="Editor" />;

  return (
    <div className="editor-page expansion-editor">
      <CommunityEditorChoicesBar editor={editor} />
      <Link className="back-link" to={backPath}>
        {params.has("returnTo") ? "Back" : back.label}
      </Link>
      <PageHead
        eyebrow={id === "new" ? "New Draft" : "Edit"}
        title={
          id === "new"
            ? kind === "sessions" && form?.kind === "challenge"
              ? "Create a Challenge"
              : editorTitles[kind]
            : `Edit ${form?.title || label(kind)}`
        }
        body={
          challenge
            ? "Share learning materials people can work through at their own pace. Offer free access or a one-time purchase."
            : editorGuidance[kind]?.body
        }
      />
      <DataState
        loading={state.loading && id !== "new"}
        hasData={!!form && (id === "new" || form.id === id)}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {id === "new" && kind === "submissions" && !params.get("resourceId") ? (
          <Prerequisite
            title="Choose a Practice Brief"
            body="Open the brief to see its objectives, constraints and deliverables before submitting work."
            to="/learning/resources?kind=example"
            action="Find a Practice Brief"
          />
        ) : id === "new" &&
          kind === "engagements" &&
          optionsState.data?.counts?.acceptedOffers === 0 ? (
          <Prerequisite
            title="Agree on the Work First"
            body="Paid engagements start from an accepted cash offer."
            to="/workspace/recruitment?tab=offers&direction=all"
            action="Review Your Offers"
          />
        ) : id === "new" &&
          kind === "campaigns" &&
          related.data &&
          related.data.pages.inventory?.total === 0 ? (
          <Prerequisite
            title="Choose an Available Placement"
            body="To run a promotion, you need a published listing you manage and an available placement."
            to={backPath}
            action="Return to Your Listings"
          />
        ) : ["contributions", "references", "rolePlans", "wrapUps", "support"].includes(kind) &&
          !projects.length ? (
          <Empty
            title={
              kind === "references"
                ? "Join a Project Before Writing a Reference"
                : ["contributions"].includes(kind)
                  ? "Choose a Project You Contribute To"
                  : "Start with a Project"
            }
            body={
              ["contributions", "references"].includes(kind)
                ? "Join a project before recording collaboration work."
                : "Create a project before adding this work."
            }
            action={
              <Link
                className="button"
                to={
                  ["contributions", "references"].includes(kind)
                    ? "/projects"
                    : `/projects/new?returnTo=${encodeURIComponent(editorPath(id))}`
                }
              >
                {["contributions", "references"].includes(kind)
                  ? "Explore Projects"
                  : "Start a Project"}
              </Link>
            }
          />
        ) : (
          form && (
            <AssetEditorShell rail={<CommunityEditorRail editor={editor} />}>
              <form
                id="community-editor-form"
                ref={editorForm}
                className={`form-stack${materialEditor ? " resource-editor" : ""}`}
                noValidate={materialEditor}
                onSubmit={e => {
                  e.preventDefault();
                  void task.run(() => save(), id === "new" ? "Draft Saved" : "Changes Saved");
                }}
              >
                <fieldset
                  key={editorSession.current}
                  disabled={materialEditor && task.pending}
                  className="resource-form-controls"
                >
                  <CommunityEditorIntroPanels editor={editor} />
                  {[...new Set(fields.map(f => f.group || "Details"))].map(group => (
                    <fieldset
                      className={`panel editor-fieldset${fields.some(f => (f.group || "Details") === group && Object.keys(fieldErrors).some(path => path === f.key || path.startsWith(f.key + "."))) ? " editor-fieldset-invalid" : ""}`}
                      key={group}
                    >
                      <legend>
                        {fields.some(
                          f => (f.group || "Details") === group && publicationRequired(f.key)
                        ) && (
                          <span className="required" aria-label="Required to publish">
                            *{" "}
                          </span>
                        )}
                        {group === "Details"
                          ? kind === "engagements"
                            ? "Work & Fee"
                            : kind === "sessions"
                              ? form.kind === "challenge"
                                ? "Challenge Details"
                                : "Session Details"
                              : "Requirements"
                          : group}
                      </legend>
                      {fields
                        .filter(f => (f.group || "Details") === group)
                        .map(field => (
                          <div key={field.key} data-field={field.key}>
                            <FieldRenderer field={field} editor={editor} />
                          </div>
                        ))}
                    </fieldset>
                  ))}
                  <CommunityEditorFooterPanels editor={editor} />
                </fieldset>
              </form>
            </AssetEditorShell>
          )
        )}
      </DataState>
      <PublishingOverlay active={publishing} label="Publishing…" />
      {blocker.state === "blocked" && (
        <Confirm
          title="Leave Unsaved Changes?"
          body="Your changes have not been saved."
          confirmLabel="Leave Editor"
          onClose={() => blocker.reset()}
          onConfirm={async () => {
            dirty.current = false;
            blocker.proceed();
          }}
        />
      )}
    </div>
  );
}
