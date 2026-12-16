import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useLocation } from "react-router-dom";
import { useApp, usePerson } from "../../app/state";
import type { MediaAttachment } from "../../domain/models";
import { services } from "../../services";
import { useUploadDestination, useUploads } from "../../uploads/hooks";
import { uploadManager } from "../../uploads/manager";
import {
  homeApi,
  type FoundryEmbed,
  type HomePost,
  type HomeTag,
  type LinkPreview,
  type ScheduledPulsePost
} from "../homeApi";
import {
  firstLink,
  MAX_BLOCKS,
  MAX_POST_UNITS,
  overLimitFrom,
  POST_LIMIT,
  postLength,
  postUnits,
  publishBlocks,
  trailingLink,
  type PostBlock
} from "../homeText";
import { errorText, useAction } from "../state";
import { usePhoneViewport } from "./primitives";
import { formatScheduledTime } from "./ScheduleMenu";

export type DraftBlock = PostBlock & { key: string };

const textBlock = (): DraftBlock => ({ key: crypto.randomUUID(), kind: "text", text: "" });
const PENDING = ["Queued", "Uploading", "Processing"];
const FAILED = ["Failed", "Inspection Failed", "Review Required", "Threat Detected"];
const MINUS = String.fromCharCode(0x2212);
const characters = (n: number) => `${n} ${n === 1 ? "character" : "characters"}`;

export function useHomeComposer({
  replyTo,
  forkOf,
  onPosted,
  initialText,
  onCancel,
  collapsibleOnPhone
}: {
  replyTo?: HomePost;
  forkOf?: HomePost;
  onPosted: (post: HomePost) => void;
  initialText?: string;
  onCancel?: () => void;
  collapsibleOnPhone: boolean;
}) {
  const { application, data, account } = useApp(),
    profileId = data.session.profileId,
    me = usePerson();
  const phone = usePhoneViewport();
  const [expanded, setExpanded] = useState(false);
  const [openScheduleOnExpand, setOpenScheduleOnExpand] = useState(false);
  const [canSchedule, setCanSchedule] = useState(false);
  const [queued, setQueued] = useState<ScheduledPulsePost[]>([]);
  const [scheduledNotice, setScheduledNotice] = useState("");
  const verifiedMember = !!profileId && account?.emailVerified !== false && !me?.moderationHidden;

  useEffect(() => {
    if (!verifiedMember || replyTo || forkOf) {
      setCanSchedule(false);
      setQueued([]);
      return;
    }
    const controller = new AbortController();
    let active = true;
    void homeApi
      .scheduled(controller.signal)
      .then(response => {
        if (!active) return;
        setCanSchedule(Boolean(response.entitled));
        setQueued(
          response.entitled ? response.items.filter(item => item.status === "scheduled") : []
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
      controller.abort();
    };
  }, [verifiedMember, profileId, replyTo, forkOf]);

  useEffect(() => {
    if (!scheduledNotice) return;
    const timer = setTimeout(() => setScheduledNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [scheduledNotice]);

  const [blocks, setBlocks] = useState<DraftBlock[]>(() => [
    { ...textBlock(), text: initialText || "" }
  ]);
  const [clientId, setClientId] = useState(() => crypto.randomUUID());
  const draftKey = useRef("");
  const [image, setImage] = useState<MediaAttachment>(),
    [picked, setPicked] = useState<string>();
  // The picked file shows at once from a local URL, released when it is no longer shown.
  useEffect(
    () => () => {
      if (picked) URL.revokeObjectURL(picked);
    },
    [picked]
  );
  const [preview, setPreview] = useState<LinkPreview | null>(null),
    [startError, setStartError] = useState("");
  // A Foundry link in the text shows its card; work attached from Foundry takes its place.
  const [linkEmbed, setLinkEmbed] = useState<FoundryEmbed | null>(null),
    [cardFor, setCardFor] = useState<string>(),
    [attached, setAttached] = useState<FoundryEmbed>(),
    [tag, setTag] = useState<HomeTag>();
  const action = useAction();
  const fileInput = useRef<HTMLInputElement>(null);
  const composerId = useRef(crypto.randomUUID()).current,
    destination = `alloy-home:${composerId}`;
  const location = useLocation();
  useUploads();
  const dropUpload = useUploadDestination<MediaAttachment>(destination, media => setImage(media));
  const removeImage = () => {
    dropUpload();
    setImage(undefined);
    setPicked(undefined);
  };
  const upload = profileId
    ? uploadManager.forDestination(application, profileId, destination).at(-1)
    : undefined;
  const uploading = !!upload && !upload.consumed && PENDING.includes(upload.status);
  const uploadError =
    upload &&
    !upload.consumed &&
    (FAILED.includes(upload.status) || (upload.status === "Uploaded" && upload.error))
      ? upload.error || "The image could not be added. Try another."
      : undefined;

  const count = postLength(blocks),
    over = count > POST_LIMIT || postUnits(blocks) > MAX_POST_UNITS;
  // The Post button is the meter: it fills with the characters used and names what is left near
  // and over the limit, where the text past the limit also shows in red.
  const overFrom = overLimitFrom(blocks),
    verb = replyTo ? "Reply" : forkOf ? "Fork" : "Post",
    left = POST_LIMIT - count,
    fill = Math.min(count, POST_LIMIT) / POST_LIMIT,
    // Calm to 70% used, amber until 20 are left, orange from there, red only over the limit.
    stage = left < 0 ? "over" : left <= 20 ? "hot" : count > POST_LIMIT * 0.7 ? "warn" : "calm";
  const buttonLabel = left < 0 ? `${MINUS}${-left}` : left <= 20 ? `${verb} · ${left}` : verb;
  const buttonName =
    left < 0
      ? `${verb}, ${characters(-left)} over the limit`
      : left <= 20
        ? `${verb}, ${characters(left)} left`
        : verb;
  // Only three moments are announced: 20 or fewer left, none left, and going over the limit.
  const zone = left < 0 ? "over" : left === 0 ? "none" : left <= 20 ? "near" : "room";
  const [announcement, setAnnouncement] = useState("");
  const lastZone = useRef(zone);
  useEffect(() => {
    const previous = lastZone.current;
    lastZone.current = zone;
    if (zone === previous) return;
    if (zone === "near" && previous === "room") setAnnouncement(`${characters(left)} left`);
    else if (zone === "none") setAnnouncement("0 characters left");
    else if (zone === "over") setAnnouncement(`${characters(-left)} over the limit`);
  }, [zone, left]);
  // A retry of unchanged content keeps its id, so a post that already arrived is not repeated.
  const draft = JSON.stringify([
    blocks.map(({ key: _key, ...block }) => block),
    image?.id,
    tag,
    attached && `${attached.kind}:${attached.id}`
  ]);
  useEffect(() => {
    if (draftKey.current && draftKey.current !== draft) setClientId(crypto.randomUUID());
    draftKey.current = draft;
  }, [draft]);
  const link = firstLink(blocks);
  useEffect(() => {
    if (!link) {
      setPreview(null);
      setLinkEmbed(null);
      setCardFor(undefined);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      homeApi
        .preview(link, controller.signal)
        .then(result => {
          setPreview(result.preview);
          setLinkEmbed(result.embed);
          setCardFor(link);
        })
        .catch(() => {
          setPreview(null);
          setLinkEmbed(null);
          setCardFor(undefined);
        });
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [link]);

  const resetDraft = () => {
    setBlocks([textBlock()]);
    setImage(undefined);
    setPicked(undefined);
    setPreview(null);
    setLinkEmbed(null);
    setCardFor(undefined);
    setAttached(undefined);
    setTag(undefined);
    setClientId(crypto.randomUUID());
  };

  const change = (key: string, patch: Partial<PostBlock>) =>
    setBlocks(current =>
      current.map(block => (block.key === key ? ({ ...block, ...patch } as DraftBlock) : block))
    );
  // A code block is its own text, so it is added on its own under the post's one text box.
  const addCode = () =>
    setBlocks(current =>
      current.length + 1 > MAX_BLOCKS
        ? current
        : [...current, { key: crypto.randomUUID(), kind: "code", language: "plaintext", code: "" }]
    );
  const removeBlock = (key: string) =>
    setBlocks(current => {
      const next = current.filter(block => block.key !== key);
      return next.length ? next : [textBlock()];
    });

  const publish = () =>
    void action.run(async () => {
      const ready: PostBlock[] = blocks.map(({ key: _key, ...block }) => block as PostBlock);
      const sent = publishBlocks(ready);
      if (forkOf && !sent.length)
        throw new Error("Add your own take, code, or follow-up when forking a post.");
      if (!sent.length && !image && !attached)
        throw new Error("Write something, add an image or attach your work.");
      if (postLength(sent) > POST_LIMIT) throw new Error(`Keep posts to ${POST_LIMIT} characters.`);
      if (postUnits(sent) > MAX_POST_UNITS)
        throw new Error("This post is too long to save. Shorten it and try again.");
      const post = await homeApi.create({
        clientId,
        blocks: sent,
        ...(image ? { imageMediaId: image.id } : {}),
        ...(replyTo ? { replyToId: replyTo.id } : tag ? { tag } : {}),
        ...(forkOf ? { forkOfId: forkOf.id } : {}),
        ...(attached ? { embed: { kind: attached.kind, id: attached.id } } : {})
      });
      resetDraft();
      if (collapsibleOnPhone && phone) setExpanded(false);
      onPosted(post);
    });

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setStartError("");
    setImage(undefined);
    setPicked(URL.createObjectURL(file));
    void services.media
      .upload(file, {
        destination: {
          key: destination,
          label: replyTo ? "Pulse Reply" : "Pulse Post",
          href: location.pathname + location.search,
          replace: true,
          silent: true
        }
      })
      .catch(error => {
        setPicked(undefined);
        setStartError(errorText(error));
      });
  };

  const handleScheduled = (item: ScheduledPulsePost) => {
    setQueued(current =>
      [...current, item].sort((a, b) => a.publishAt.localeCompare(b.publishAt))
    );
    resetDraft();
    setScheduledNotice(`Scheduled for ${formatScheduledTime(item.publishAt)}.`);
    if (collapsibleOnPhone && phone) setExpanded(false);
  };

  const handleCancelledScheduled = (id: string) =>
    setQueued(current => current.filter(item => item.id !== id));

  // As on the posted card: a trailing first link fades once its card shows here. Attached work in
  // place of the link's own Foundry card means the link has no card.
  const linkCard =
    cardFor === link &&
    (!!preview ||
      (!!linkEmbed &&
        (!attached || (attached.kind === linkEmbed.kind && attached.id === linkEmbed.id))));
  const trailing = linkCard ? trailingLink(blocks) : undefined;
  const hasWrittenTake = blocks.some(block =>
    block.kind === "text" ? block.text.trim().length > 0 : block.code.trim().length > 0
  );
  const empty = forkOf ? !hasWrittenTake : !hasWrittenTake && !image && !attached;
  const plainDraftText = blocks
    .filter((block): block is DraftBlock & { kind: "text" } => block.kind === "text")
    .map(block => block.text)
    .join("\n\n");
  const hasNonTextAttachment =
    blocks.some(block => block.kind === "code") || !!(image || picked || attached);
  const dismissComposer =
    onCancel || (collapsibleOnPhone && !replyTo && phone ? () => setExpanded(false) : undefined);

  return {
    account,
    profileId,
    me,
    location,
    phone,
    expanded,
    setExpanded,
    openScheduleOnExpand,
    setOpenScheduleOnExpand,
    canSchedule,
    queued,
    scheduledNotice,
    blocks,
    image,
    picked,
    preview,
    startError,
    linkEmbed,
    attached,
    setAttached,
    tag,
    setTag,
    action,
    fileInput,
    removeImage,
    uploading,
    uploadError,
    over,
    overFrom,
    fill,
    stage,
    buttonLabel,
    buttonName,
    announcement,
    trailing,
    empty,
    plainDraftText,
    hasNonTextAttachment,
    dismissComposer,
    change,
    addCode,
    removeBlock,
    publish,
    handleFileChange,
    handleScheduled,
    handleCancelledScheduled
  };
}
