import { Copy, DownloadSimple, ShareNetwork } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { useApp } from "../../app/state";
import type { Milestone, Profile, Project, Role } from "../../domain/models";
import { projectCoverMediaId } from "../../domain/project-media";
import { ServiceError } from "../../domain/models";
import { useMediaSource } from "../ResponsiveMedia";
import { ErrorBox, Modal } from "../ui";
import { InlineLoader } from "../loading/Loaders";
import { composeShareCard, type ShareCard } from "./compose";
import "./share-card.css";
import { profilePath } from "../../domain/profile-path";

// Pages with these buttons are also rendered on the server, where there is no window yet; the link
// only matters once someone opens the share dialog in the browser.
const absolute = (path: string) =>
  typeof window === "undefined" ? path : new URL(path, window.location.origin).href;
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "foundry";

/** Prepares the card image and offers the device's share sheet (with the image where the device
 * accepts files), a download, and the link. */
/** Where a post can be started with its text and link filled in. The image is attached by hand,
 * because these pages accept text and links only. */
function postLinks(text: string, url: string, title: string) {
  const enc = encodeURIComponent;
  return [
    ["X", `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}`],
    ["Bluesky", `https://bsky.app/intent/compose?text=${enc(`${text} ${url}`)}`],
    ["Reddit", `https://www.reddit.com/submit?url=${enc(url)}&title=${enc(title)}`],
    ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`]
  ] as const;
}

function ShareCardDialog({
  title,
  card,
  fileName,
  post,
  onClose
}: {
  title: string;
  card: ShareCard;
  fileName: string;
  /** Ready-to-post text, offered with links to start a post on each network. */
  post?: string;
  onClose: () => void;
}) {
  const [postCopied, setPostCopied] = useState(false);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<string>();
  const [error, setError] = useState<Error>();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let current = true,
      url = "";
    composeShareCard(card)
      .then(blob => {
        if (!current) return;
        url = URL.createObjectURL(blob);
        setFile(new File([blob], `${fileName}.png`, { type: "image/png" }));
        setPreview(url);
      })
      .catch(
        reason => current && setError(reason instanceof Error ? reason : new Error(String(reason)))
      );
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
    // The card is built once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const shareFiles =
    !!file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  const shareLink = typeof navigator.share === "function";
  const share = async () => {
    setError(undefined);
    try {
      await navigator.share(
        shareFiles ? { files: [file!], title, url: card.url } : { title, url: card.url }
      );
    } catch (reason) {
      // Closing the share sheet is not a failure.
      if ((reason as DOMException)?.name !== "AbortError")
        setError(
          new ServiceError(
            "PERMISSION",
            "Sharing is unavailable here. Download the image or copy the link."
          )
        );
    }
  };
  const download = () => {
    if (!preview) return;
    const anchor = document.createElement("a");
    anchor.href = preview;
    anchor.download = `${fileName}.png`;
    anchor.click();
  };
  const copy = async () => {
    setError(undefined);
    try {
      await navigator.clipboard.writeText(card.url);
      setCopied(true);
    } catch {
      setError(
        new ServiceError(
          "PERMISSION",
          "Copying is unavailable here. Copy the address from your browser."
        )
      );
    }
  };
  return (
    <Modal title={title} onClose={onClose} className="share-card-dialog" portal>
      <div className="share-card-preview">
        {preview ? (
          <img src={preview} alt={`Share card preview: ${title}`} />
        ) : !error ? (
          <InlineLoader label="Preparing the card…" />
        ) : null}
      </div>
      <ErrorBox error={error} />
      <div className="share-card-actions">
        {(shareFiles || shareLink) && (
          <button type="button" className="button" disabled={!file} onClick={() => void share()}>
            <ShareNetwork size={17} aria-hidden="true" />
            {shareFiles ? "Share Image" : "Share Link"}
          </button>
        )}
        <button type="button" className="button subtle" disabled={!preview} onClick={download}>
          <DownloadSimple size={17} aria-hidden="true" />
          Download Image
        </button>
        <button type="button" className="button subtle" onClick={() => void copy()}>
          <Copy size={17} aria-hidden="true" />
          {copied ? "Link Copied" : "Copy Link"}
        </button>
      </div>
      {post && (
        <div className="share-card-post">
          <p className="preserve-lines">{post}</p>
          <div className="share-card-actions">
            <button
              type="button"
              className="button subtle"
              onClick={() =>
                void navigator.clipboard.writeText(`${post}\n${card.url}`).then(
                  () => setPostCopied(true),
                  () =>
                    setError(
                      new ServiceError(
                        "PERMISSION",
                        "Copying is unavailable here. Select the text instead."
                      )
                    )
                )
              }
            >
              <Copy size={17} aria-hidden="true" />
              {postCopied ? "Post Copied" : "Copy Post"}
            </button>
            {postLinks(post, card.url, title).map(([network, href]) => (
              <a
                key={network}
                className="button subtle"
                href={href}
                target="_blank"
                rel="noopener noreferrer"
              >
                Post on {network}
              </a>
            ))}
          </div>
          <p className="small muted">Download the image and attach it to your post.</p>
        </div>
      )}
    </Modal>
  );
}

function ShareButton({ label, onOpen }: { label: string; onOpen: () => void }) {
  return (
    <button type="button" className="button subtle share-card-button" onClick={onOpen}>
      <ShareNetwork size={17} aria-hidden="true" />
      {label}
    </button>
  );
}

/** A devlog card for one completed milestone, with a post ready for X, Bluesky, Reddit and LinkedIn. */
export function ShareDevlogButton({
  project,
  milestone,
  milestones,
  openRoles
}: {
  project: Project;
  milestone: Milestone;
  milestones: Milestone[];
  openRoles: number;
}) {
  const [open, setOpen] = useState(false);
  const coverImage = useMediaSource(projectCoverMediaId(project), undefined, 960);
  const complete = milestones.filter(item => item.status === "complete").length;
  const url = absolute(`/projects/${encodeURIComponent(project.id)}`);
  const card: ShareCard = {
    kind: "devlog",
    project: project.name,
    milestone: milestone.title,
    summary: project.tagline,
    progress: { complete, total: milestones.length },
    openRoles,
    cover: coverImage.src,
    url
  };
  const post = `Devlog: ${project.name} just finished "${milestone.title}". ${complete} of ${milestones.length} ${milestones.length === 1 ? "milestone" : "milestones"} complete${openRoles ? `, and we're recruiting for ${openRoles} open ${openRoles === 1 ? "role" : "roles"}` : ""}.`;
  return (
    <>
      <button type="button" className="text-link" onClick={() => setOpen(true)}>
        Share Devlog Card
      </button>
      {open && (
        <ShareCardDialog
          title={`${project.name} · ${milestone.title}`}
          card={card}
          fileName={slug(`${project.name}-${milestone.title}-devlog`)}
          post={post}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

/** "Share This Role": a condensed role page as an image. */
export function ShareRoleButton({
  project,
  role,
  status,
  tags,
  facts
}: {
  project: Project;
  role: Role;
  /** The recruitment status, tags and hours/pay line exactly as the role page shows them. */
  status: string;
  tags: string[];
  facts: string;
}) {
  const { data } = useApp();
  const [open, setOpen] = useState(false);
  const owner = data.profiles.find(profile => profile.id === project.ownerId);
  const coverImage = useMediaSource(projectCoverMediaId(project), undefined, 960);
  const ownerImage = useMediaSource(owner?.avatarMediaId, owner?.avatar, 128);
  const card: ShareCard = {
    kind: "role",
    tags,
    title: role.title,
    project: project.name,
    tagline: project.tagline,
    proposition: role.description,
    facts,
    status,
    cover: coverImage.src,
    owner: owner ? { name: owner.name, avatar: ownerImage.src } : undefined,
    url: absolute(
      `/projects/${encodeURIComponent(project.id)}/roles/${encodeURIComponent(role.id)}`
    )
  };
  return (
    <>
      <ShareButton label="Share This Role" onOpen={() => setOpen(true)} />
      {open && (
        <ShareCardDialog
          title={`${role.title} · ${project.name}`}
          card={card}
          fileName={slug(`${project.name}-${role.title}`)}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

const availabilityLabel = (profile: Profile) =>
  profile.availability === "open"
    ? "Open to projects"
    : profile.availability === "limited"
      ? "Limited availability"
      : undefined;

/** "Share Portfolio": a condensed profile, with selected work, as an image. */
export function SharePortfolioButton({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false);
  const works = profile.portfolio.filter(item => item.title).slice(0, 3);
  const photo = useMediaSource(profile.avatarMediaId, profile.avatar, 320);
  // A fixed number of reads keeps the hook order stable.
  const first = useMediaSource(works[0]?.mediaId, undefined, 480);
  const second = useMediaSource(works[1]?.mediaId, undefined, 480);
  const third = useMediaSource(works[2]?.mediaId, undefined, 480);
  const images = [first, second, third];
  const card: ShareCard = {
    kind: "portfolio",
    name: profile.name,
    handle: profile.handle,
    headline: profile.headline,
    availability: availabilityLabel(profile),
    avatar: photo.src,
    works: works.map((work, index) => ({
      title: work.title,
      kind: work.kind,
      image: work.mediaId ? images[index].src : undefined
    })),
    url: absolute(profilePath(profile))
  };
  return (
    <>
      <ShareButton label="Share Portfolio" onOpen={() => setOpen(true)} />
      {open && (
        <ShareCardDialog
          title={`${profile.name} · Portfolio`}
          card={card}
          fileName={slug(`${profile.name}-portfolio`)}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
