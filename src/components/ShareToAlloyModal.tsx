import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useTask } from "../app/state";
import { homeApi, type FoundryEmbed } from "../alloy/homeApi";
import { Link, useNavigate } from "./ApplicationNavigation";
import { ErrorBox, Field, Modal } from "./ui";
import "./share-to-alloy.css";

/** A product or course a creator just published, offered as an Alloy Home post. */
export type ShareItem = { kind: "product" | "course"; id: string; title: string; version?: string };
const POST_LIMIT = 4000;
const KIND_LABEL = { product: "Marketplace Product", course: "Course" } as const;

/** The post a share starts from: a new release names its version. */
export const shareDraft = (item: ShareItem) =>
  item.version ? `Released v${item.version} of ${item.title} on Foundry.` : `Just shipped ${item.title} on Foundry.`;
/** Navigation state that opens the prompt on the page a publish lands on. */
export const shareState = (item: ShareItem) => ({ shareToAlloy: item });

/** The item as its Home card shows it, read from the creator's own attachable work. */
function usePreview(item: ShareItem) {
  const [embed, setEmbed] = useState<FoundryEmbed | null>();
  useEffect(() => {
    const controller = new AbortController();
    homeApi
      .attachables(item.title.slice(0, 100), controller.signal)
      .then(result => setEmbed(result.items.find(entry => entry.kind === item.kind && entry.id === item.id) ?? null))
      // The preview only illustrates the post; the post still carries the item without it.
      .catch(() => !controller.signal.aborted && setEmbed(null));
    return () => controller.abort();
  }, [item.kind, item.id, item.title]);
  return embed;
}

function EmbedPreview({ item, embed }: { item: ShareItem; embed?: FoundryEmbed | null }) {
  const detail =
    embed && (embed.kind === "product" || embed.kind === "course")
      ? [embed.priceLabel, embed.kind === "product" ? embed.storeName : embed.lessonCount ? `${embed.lessonCount} lessons` : undefined]
          .filter(Boolean)
          .join(" · ")
      : "";
  return (
    <div className="share-to-alloy-embed" aria-label="Attached to the post">
      <small>
        {KIND_LABEL[item.kind]}
        {embed?.kind === "product" && embed.categoryLabel ? ` · ${embed.categoryLabel}` : ""}
      </small>
      <strong>{embed?.title || item.title}</strong>
      {detail && <span className="small muted">{detail}</span>}
    </div>
  );
}

/**
 * After a creator publishes a product, a release or a course: an editable "shipped" post for Alloy
 * Home with the item attached as its Foundry card. Not now closes it; the publish already succeeded,
 * so a failure here only shows an error in the prompt.
 */
export function ShareToAlloyModal({ item, onClose }: { item: ShareItem; onClose: () => void }) {
  const task = useTask(),
    embed = usePreview(item);
  const [text, setText] = useState(() => shareDraft(item)),
    [clientId] = useState(() => crypto.randomUUID()),
    [postId, setPostId] = useState<string>();
  const share = () =>
    void task.run(async () => {
      const post = await homeApi.create({
        clientId,
        blocks: [{ kind: "text", text: text.trim() }],
        tag: "shipped",
        embed: { kind: item.kind, id: item.id }
      });
      setPostId(post.id);
    });

  return (
    <Modal title={postId ? "Shared to Alloy Home" : "Share to Alloy Home?"} onClose={onClose} dismissible={!task.pending}>
      {postId ? (
        <div className="form-stack share-to-alloy">
          <p role="status">Your post is on Alloy Home.</p>
          <div className="actions">
            <Link className="button" to={`/alloy/posts/${encodeURIComponent(postId)}`}>
              View Post
            </Link>
            <button type="button" className="button subtle" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      ) : (
        <form
          className="form-stack share-to-alloy"
          onSubmit={event => {
            event.preventDefault();
            share();
          }}
        >
          <p className="muted">Tell people on Alloy Home what you shipped.</p>
          <Field label="Post">
            <textarea
              value={text}
              rows={3}
              maxLength={POST_LIMIT}
              disabled={task.pending}
              onChange={event => setText(event.target.value)}
            />
          </Field>
          <div className="share-to-alloy-meta">
            <span className="share-to-alloy-tag">Shipped</span>
            <small className="muted">
              {text.length.toLocaleString()} / {POST_LIMIT.toLocaleString()}
            </small>
          </div>
          <EmbedPreview item={item} embed={embed} />
          <ErrorBox error={task.error} />
          <div className="actions">
            <button className="button" disabled={task.pending || !text.trim()}>
              {task.pending ? "Sharing…" : "Share to Alloy Home"}
            </button>
            <button type="button" className="button subtle" disabled={task.pending} onClick={onClose}>
              Not now
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

/** Opens the prompt a publish put in this page's navigation state, once: closing it clears the
 * state, so reloading or going back does not ask again. */
export function ShareToAlloyAfterPublish() {
  const location = useLocation(),
    navigate = useNavigate();
  const item = (location.state as { shareToAlloy?: ShareItem } | null)?.shareToAlloy;
  if (!item) return null;
  return (
    <ShareToAlloyModal
      item={item}
      onClose={() => navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, { replace: true, state: null })}
    />
  );
}
