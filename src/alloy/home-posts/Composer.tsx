import { lazy, Suspense, type CSSProperties } from "react";
import { Clock, Code, ImageSquare, X } from "@/components/icons";
import { Link } from "../../components/ApplicationNavigation";
import { LoadingIcon } from "../../components/loading/Loaders";
import { authenticationPath } from "../../domain/application";
import type { HomePost } from "../homeApi";
import { FoundryEmbedCard } from "../HomeEmbedCard";
import { hiddenForCard, MAX_BLOCKS } from "../homeText";
import { Avatar, ErrorNotice } from "../ui";
import { AttachMenu, TagMenu } from "./ComposerMenus";
import { ForkedPostCard, LinkCard, SignInPrompt } from "./primitives";
import { ScheduleMenu } from "./ScheduleMenu";
import { TextSection } from "./TextSection";
import { useHomeComposer } from "./useHomeComposer";

// Code editor loads only when a member edits a code block.
const HomeCodeEditor = lazy(() => import("../HomeCodeEditor"));

/** The post, fork, and reply composer: text, code blocks, one image, Foundry/Glint embeds and optional scheduling. */
export function Composer({
  replyTo,
  forkOf,
  onPosted,
  autoFocus = false,
  initialText,
  onCancel,
  collapsibleOnPhone = false
}: {
  replyTo?: HomePost;
  forkOf?: HomePost;
  onPosted: (post: HomePost) => void;
  autoFocus?: boolean;
  /** Text the composer opens with, as from a share link; the member edits it before posting. */
  initialText?: string;
  /** Shows Cancel, which discards the draft through the caller. */
  onCancel?: () => void;
  /** Collapses the composer to a single-line trigger pill on mobile (<768px) until tapped. */
  collapsibleOnPhone?: boolean;
}) {
  const c = useHomeComposer({
    replyTo,
    forkOf,
    onPosted,
    initialText,
    onCancel,
    collapsibleOnPhone
  });

  // Members the server would refuse never get a composer; the server still checks every post.
  if (!c.profileId) return <SignInPrompt>Sign in to post, reply, and fork ideas.</SignInPrompt>;
  if (c.account && !c.account.emailVerified)
    return (
      <div className="alloy-home-signin">
        <p>Verify your email to post on Pulse.</p>
        <Link
          className="alloy-primary"
          to={authenticationPath("/verify-email", "alloy", c.location.pathname + c.location.search)}
        >
          Verify Email
        </Link>
      </div>
    );
  if (c.me?.moderationHidden)
    return (
      <div className="alloy-home-signin">
        <p>Your account cannot access Pulse.</p>
      </div>
    );

  const collapsedPhone = collapsibleOnPhone && !replyTo && !forkOf && c.phone && !c.expanded;
  if (collapsedPhone) {
    return (
      <div className="alloy-home-composer-collapsed">
        <button
          type="button"
          className="alloy-home-composer-trigger"
          aria-expanded="false"
          onClick={() => c.setExpanded(true)}
        >
          <span className="alloy-home-composer-avatar" aria-hidden="true">
            <Avatar person={c.me} initials />
          </span>
          <span className="alloy-home-composer-prompt">
            Share a build update, diff, screenshot, or shipped link.
          </span>
          <span className="alloy-home-composer-pill">Post</span>
        </button>
        {c.canSchedule && c.queued.length > 0 && (
          <button
            type="button"
            className="alloy-home-schedule-pill alloy-home-schedule-pill-inline"
            onClick={() => {
              c.setOpenScheduleOnExpand(true);
              c.setExpanded(true);
            }}
          >
            <Clock size={14} aria-hidden="true" />
            <span>Scheduled · {c.queued.length}</span>
          </button>
        )}
        {c.scheduledNotice && (
          <p className="alloy-home-schedule-status" role="status">
            {c.scheduledNotice}
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      className="alloy-home-composer"
      onSubmit={event => {
        event.preventDefault();
        c.publish();
      }}
    >
      <div className="alloy-home-composer-avatar" aria-hidden="true">
        <Avatar person={c.me} initials />
      </div>
      <div className="alloy-home-composer-body">
        {c.blocks.map((block, index) =>
          block.kind === "text" ? (
            <TextSection
              key={block.key}
              label={replyTo ? "Reply" : forkOf ? "Your take" : "Post"}
              placeholder={
                replyTo
                  ? "Write a reply"
                  : forkOf
                    ? "Add your take, code, or follow-up on this idea."
                    : "Share a build update, diff, screenshot, or shipped link."
              }
              value={block.text}
              rows={replyTo ? 1 : 2}
              disabled={c.action.pending}
              autoFocus={(autoFocus || (collapsibleOnPhone && c.phone && c.expanded)) && index === 0}
              overFrom={c.overFrom[index]}
              fade={
                c.trailing?.block === index ? hiddenForCard(block.text, c.trailing.from) : undefined
              }
              onChange={text => c.change(block.key, { text })}
            />
          ) : (
            <div key={block.key} className="alloy-home-code-draft">
              <Suspense
                fallback={
                  <textarea
                    className="alloy-home-input"
                    aria-label="Code"
                    disabled
                    value={block.code}
                    readOnly
                  />
                }
              >
                <HomeCodeEditor
                  label="Code"
                  value={block.code}
                  language={block.language}
                  disabled={c.action.pending}
                  overFrom={c.overFrom[index]}
                  onChange={code => c.change(block.key, { code })}
                  onLanguage={language => c.change(block.key, { language })}
                />
              </Suspense>
              <button
                type="button"
                className="alloy-icon"
                aria-label="Remove Code Block"
                onClick={() => c.removeBlock(block.key)}
              >
                <X size={16} />
              </button>
            </div>
          )
        )}
        {c.picked && (
          <div className="alloy-home-image-draft">
            <img className="alloy-home-image" src={c.picked} alt="" />
            {c.uploading && (
              <span className="alloy-home-image-busy" role="status" aria-label="Uploading image">
                <LoadingIcon size={16} />
              </span>
            )}
            <button
              type="button"
              className="alloy-home-image-remove"
              aria-label="Remove Image"
              onClick={c.removeImage}
            >
              <X size={16} weight="bold" />
            </button>
          </div>
        )}
        {c.attached ? (
          <FoundryEmbedCard embed={c.attached} onRemove={() => c.setAttached(undefined)} />
        ) : (
          c.linkEmbed && <FoundryEmbedCard embed={c.linkEmbed} interactive={false} />
        )}
        {c.preview && <LinkCard link={c.preview} />}
        {forkOf && <ForkedPostCard forkOf={forkOf} interactive={false} />}
        {c.scheduledNotice && (
          <p className="alloy-home-schedule-status" role="status">
            {c.scheduledNotice}
          </p>
        )}
        <ErrorNotice error={c.uploadError || c.startError || c.action.error} />
      </div>
      <div className="alloy-home-composer-bar">
        <input
          ref={c.fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={c.handleFileChange}
        />
        <button
          type="button"
          className="alloy-icon"
          aria-label="Add Image"
          disabled={!!(c.image || c.picked) || c.action.pending}
          onClick={() => c.fileInput.current?.click()}
        >
          <ImageSquare size={20} />
        </button>
        <button
          type="button"
          className="alloy-icon"
          aria-label="Add Code Block"
          disabled={c.blocks.length + 1 > MAX_BLOCKS || c.action.pending}
          onClick={c.addCode}
        >
          <Code size={20} />
        </button>
        <AttachMenu onPick={c.setAttached} />
        {!replyTo && <TagMenu tag={c.tag} onPick={c.setTag} />}
        {!replyTo && !forkOf && c.canSchedule && (
          <ScheduleMenu
            draftText={c.plainDraftText}
            tag={c.tag}
            hasNonTextAttachment={c.hasNonTextAttachment}
            queued={c.queued}
            defaultOpen={c.openScheduleOnExpand}
            onDefaultOpenHandled={() => c.setOpenScheduleOnExpand(false)}
            onScheduled={c.handleScheduled}
            onCancelled={c.handleCancelledScheduled}
          />
        )}
        <span className="sr-only" aria-live="polite">
          {c.announcement}
        </span>
        {c.dismissComposer && (
          <button
            type="button"
            className="alloy-secondary"
            disabled={c.action.pending}
            onClick={c.dismissComposer}
          >
            Cancel
          </button>
        )}
        <button
          className="alloy-home-post-button"
          data-stage={c.stage}
          style={{ "--meter": c.fill } as CSSProperties}
          aria-label={c.buttonName}
          disabled={c.action.pending || c.over || c.empty || c.uploading || (!!c.picked && !c.image)}
        >
          <span aria-hidden="true">{c.buttonLabel}</span>
          {/* The fill, with the label again on top of it in a color that reads on the fill. */}
          <span className="alloy-home-post-meter" aria-hidden="true">
            <span>{c.buttonLabel}</span>
          </span>
        </button>
      </div>
    </form>
  );
}
