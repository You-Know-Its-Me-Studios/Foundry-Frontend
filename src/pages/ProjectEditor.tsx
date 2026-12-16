import { ArrowLeft, LinkSimple } from "@/components/icons";
import "./foundry-workspace.css";
import "./foundry-creator.css";
import "../components/NextStepBar.css";
import { Link } from "../components/ApplicationNavigation";
import { AssetEditorShell } from "../components/AssetActionRail";
import { PublishingOverlay } from "../components/loading/Loaders";
import { PageFrame } from "../components/PageFrame";
import { ErrorBox, PageHead, RequireSession, Unavailable } from "../components/ui";
import { ServiceError } from "../domain/models";
import { ImportExistingProject } from "../member-tools/ImportProject";
import { evidenceLimit } from "./project-editor/helpers";
import { ProjectBasicsSection } from "./project-editor/ProjectBasicsSection";
import {
  ApplicantPreviewModal,
  PublishedNextStepsBar,
  ReloadProjectModal,
  UnsavedChangesModal
} from "./project-editor/ProjectEditorModals";
import { ProjectEditorRail } from "./project-editor/ProjectEditorRail";
import { ProjectRolesSection } from "./project-editor/ProjectRolesSection";
import { useProjectEditor } from "./project-editor/useProjectEditor";

export function ProjectEditor() {
  return (
    <RequireSession>
      <Editor />
    </RequireSession>
  );
}

function Editor() {
  const editor = useProjectEditor();
  const { projectId, person, params, existing, savedId, published, task, input } = editor;

  if (projectId && !existing) return <Unavailable label="Project Draft" />;
  if (existing && existing.ownerId !== person.id)
    return (
      <div className="container narrow section">
        <ErrorBox error="Only the project owner can edit this draft." />
        <Link className="button subtle" to={`/projects/${existing.id}`}>
          View Project
        </Link>
      </div>
    );

  const projectRail = (
    <ProjectEditorRail
      input={input}
      model={editor.model}
      saved={editor.saved}
      savedId={savedId}
      published={published}
      dirty={editor.dirty}
      recruiting={editor.recruiting}
      openRoleCount={editor.openRoles.length}
      linkCount={editor.links.length}
      stageLabel={editor.stageLabel}
      categoryLabel={editor.categoryLabel}
      missing={editor.missing}
      readiness={editor.readiness}
      taskPending={task.pending}
      publishing={editor.publishing}
      onPublish={editor.handlePublish}
      onOpenPreview={() => editor.setPreview(true)}
      onDraftDeleted={editor.handleDraftDeleted}
    />
  );

  return (
    <PageFrame className="foundry-page project-editor-page">
      {editor.reloadConfirmation && (
        <ReloadProjectModal
          error={task.error}
          pending={task.pending}
          onClose={() => editor.setReloadConfirmation(false)}
          onReload={() => void editor.reloadProject()}
        />
      )}
      <Link className="back-link" to="/workspace/projects">
        <ArrowLeft size={16} aria-hidden="true" />
        Projects
      </Link>
      <PageHead
        variant="operational"
        title={savedId ? input.name || "Edit Project" : "New Project"}
        body={savedId ? undefined : "Draft your showcase or open collaborative roles."}
      />
      {editor.publishedNotice && (
        <PublishedNextStepsBar
          notice={editor.publishedNotice}
          onDismiss={() => editor.setPublishedNotice(null)}
        />
      )}
      {task.error instanceof ServiceError && task.error.code === "CONFLICT" && (
        <section className="info-box">
          <p>
            Your edits are still here. Reload the saved project to get the latest version.
          </p>
          <button
            className="button subtle"
            type="button"
            disabled={task.pending}
            onClick={() => editor.setReloadConfirmation(true)}
          >
            Review Reload
          </button>
        </section>
      )}
      <AssetEditorShell rail={projectRail}>
        <form
          id="foundry-project-editor"
          className="project-editor-form"
          noValidate
          onSubmit={e => {
            e.preventDefault();
            void task.run(() => editor.save(), published ? "Changes saved." : "Draft saved.");
          }}
        >
          <div className="project-import-strip">
            <LinkSimple size={18} aria-hidden="true" />
            <p>
              <strong>Import from GitHub.</strong> Fill in the name, pitch, overview and links from
              a public README or pasted Markdown.
            </p>
            <ImportExistingProject
              initiallyOpen={params.get("import") === "1"}
              create={async imported => {
                editor.set({
                  name: imported.name.slice(0, 80),
                  tagline: imported.tagline,
                  overview: imported.overview,
                  evidence: [
                    ...input.evidence,
                    ...[
                      ...(imported.source ? [{ title: "GitHub Repo", url: imported.source }] : []),
                      ...imported.links
                    ]
                      .filter(link => !input.evidence.some(item => item.url === link.url))
                      .slice(0, Math.max(0, evidenceLimit - input.evidence.length))
                      .map(link => ({
                        id: `evidence-${crypto.randomUUID()}`,
                        title: link.title,
                        description: "Imported source link; ownership and rights are not verified.",
                        kind: "technical / design work" as const,
                        visibility: "public" as const,
                        url: link.url
                      }))
                  ]
                });
              }}
            />
          </div>
          <fieldset disabled={task.pending} className="project-editor-fields">
            <ProjectBasicsSection
              input={input}
              showTemplates={!existing && !savedId}
              savedId={savedId}
              recruiting={editor.recruiting}
              aiUsage={editor.aiUsage}
              galleryUploadKey={editor.galleryUploadKey}
              clips={editor.clips}
              links={editor.links}
              technicalNotes={editor.technicalNotes}
              onChange={editor.set}
              onBuiltWithChange={builtWith =>
                editor.setInput(current => ({ ...current, builtWith }))
              }
              onAddEvidence={editor.addEvidence}
              onSetEvidence={editor.setEvidence}
            />
            <ProjectRolesSection
              input={input}
              recruiting={editor.recruiting}
              roles={editor.roles}
              setRoles={editor.setRoles}
              onChange={editor.set}
              onAddRole={editor.addRole}
            />
            <ErrorBox
              error={task.error}
              hideFields={task.error?.code === "CONFLICT" && !!task.error.fields.expectedRevision}
            />
          </fieldset>
        </form>
      </AssetEditorShell>
      {editor.preview && (
        <ApplicantPreviewModal
          model={editor.model}
          recruiting={editor.recruiting}
          modeledRoles={editor.modeledRoles}
          published={published}
          taskPending={task.pending}
          publishing={editor.publishing}
          missing={editor.missing}
          onClose={() => editor.setPreview(false)}
          onPublish={editor.handlePublish}
        />
      )}
      <UnsavedChangesModal blocker={editor.blocker} />
      <PublishingOverlay active={editor.publishing} label="Publishing project…" />
    </PageFrame>
  );
}
