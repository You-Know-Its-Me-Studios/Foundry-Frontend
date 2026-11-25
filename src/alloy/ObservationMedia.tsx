import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Image as ImageIcon, Microphone, MonitorPlay, X } from "@phosphor-icons/react";
import { useApp } from "../app/state";
import type { MediaAttachment } from "../domain/models";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import { useUploadDestination, useUploadPicker, useUploads } from "../uploads/hooks";
import { uploadManager } from "../uploads/manager";
import { Recorder, canRecord, type RecordingKind } from "./Recorder";
import { useAction, useResource } from "./state";
import { ErrorNotice } from "./ui";
import { ImageLightbox } from "../components/ImageLightbox";
import styles from "./WorkbenchMedia.module.css";

const PENDING = ["Queued", "Uploading", "Processing"],
  FAILED = ["Failed", "Inspection Failed", "Review Required", "Threat Detected"];

/** One file attached to something being written. It uploads quietly and reports its own progress here. */
export function useAttachmentUpload(key: string, label: string) {
  const { services, application, data } = useApp(),
    profileId = data.session.profileId,
    location = useLocation();
  const [media, setMedia] = useState<MediaAttachment>();
  const supersede = useUploadDestination<MediaAttachment>(key, value => setMedia(value));
  useUploads();
  const latest = profileId
    ? uploadManager.forDestination(application, profileId, key).at(-1)
    : undefined;
  const processing = !!latest && !latest.consumed && PENDING.includes(latest.status);
  const failure =
    latest && !latest.consumed && FAILED.includes(latest.status)
      ? latest.error || "This file could not be attached. Try again."
      : undefined;
  return {
    media,
    processing,
    failure,
    upload: (file: File) =>
      services.media.upload(file, {
        destination: {
          key,
          label,
          href: location.pathname + location.search,
          replace: true,
          silent: true
        }
      }),
    clear: () => {
      supersede();
      setMedia(undefined);
    }
  };
}

/** Buttons that attach a voice note, a screen clip or an image, and the attached file once it is ready. */
export function AttachmentControls({
  attachment,
  disabled,
  imageLabel = "Image"
}: {
  attachment: ReturnType<typeof useAttachmentUpload>;
  disabled?: boolean;
  imageLabel?: string;
}) {
  const [recording, setRecording] = useState<RecordingKind>();
  const openPicker = useUploadPicker(),
    choosing = useAction();
  if (attachment.media)
    return (
      <div className={styles.attachedFile}>
        <span>
          {attachment.media.mime.startsWith("audio/") ? (
            <Microphone size={16} />
          ) : attachment.media.mime.startsWith("video/") ? (
            <MonitorPlay size={16} />
          ) : (
            <ImageIcon size={16} />
          )}
          {attachment.media.name}
        </span>
        <button
          type="button"
          className="alloy-icon"
          aria-label="Remove Attachment"
          disabled={disabled}
          onClick={attachment.clear}
        >
          <X size={14} />
        </button>
      </div>
    );
  const imagePicker = (initialFiles?: File[]) => ({
    destination: "Observation Image",
    accept: "image/png,image/jpeg,image/webp,image/gif",
    hint: "One PNG, JPEG, WebP, or GIF, up to 10 MB.",
    ...(initialFiles?.length ? { initialFiles } : {}),
    choose: (files: File[]) =>
      choosing
        .run(async () => {
          if (files.length !== 1) throw new Error("Choose one image.");
          await attachment.upload(files[0]);
        })
        .then(() => undefined)
  });
  return (
    <div
      className={styles.attachControls}
      onDragOver={event => {
        if (!disabled && !choosing.pending && event.dataTransfer.types.includes("Files"))
          event.preventDefault();
      }}
      onDrop={event => {
        if (disabled || choosing.pending || !event.dataTransfer.files.length) return;
        event.preventDefault();
        openPicker(imagePicker(Array.from(event.dataTransfer.files)));
      }}
    >
      <ErrorNotice error={attachment.failure || choosing.error} />
      {attachment.processing ? (
        <p className="alloy-muted" role="status">
          Checking the attachment…
        </p>
      ) : recording ? (
        <Recorder
          kind={recording}
          attach={attachment.upload}
          close={() => setRecording(undefined)}
        />
      ) : (
        <div className={styles.attachButtons} role="group" aria-label="Attach to This Observation">
          {canRecord("voice") && (
            <button
              type="button"
              className="alloy-secondary"
              disabled={disabled}
              onClick={() => setRecording("voice")}
            >
              <Microphone size={17} />
              Voice Note
            </button>
          )}
          {canRecord("screen") && (
            <button
              type="button"
              className="alloy-secondary"
              disabled={disabled}
              onClick={() => setRecording("screen")}
            >
              <MonitorPlay size={17} />
              Screen Clip
            </button>
          )}
          <button
            type="button"
            className="alloy-secondary"
            disabled={disabled || choosing.pending}
            onClick={() => openPicker(imagePicker())}
          >
            <ImageIcon size={17} />
            {imageLabel}
          </button>
        </div>
      )}
    </div>
  );
}

/** The recording or image attached to a saved observation. */
export function ObservationAttachment({
  mediaId,
  media
}: {
  mediaId: string;
  media?: { name: string; mime: string; size: number };
}) {
  const { services } = useApp();
  const source = useResource(() => services.media.url(mediaId), `media-url:${mediaId}`, {
    maxAge: 60_000
  });
  const [failed, setFailed] = useState(false),
    [viewing, setViewing] = useState(false);
  if (!media) return null;
  if (source.error || failed)
    return (
      <ErrorNotice
        error="This attachment could not be loaded."
        retry={() => {
          setFailed(false);
          void source.refresh();
        }}
      />
    );
  if (!source.data)
    return (
      <p className="alloy-muted" role="status">
        Loading Attachment…
      </p>
    );
  if (media.mime.startsWith("audio/"))
    return (
      <audio
        className={styles.recording}
        controls
        preload="metadata"
        src={source.data}
        aria-label={`Voice note: ${media.name}`}
        onError={() => setFailed(true)}
      />
    );
  if (media.mime.startsWith("video/"))
    return (
      <video
        className={styles.recording}
        controls
        playsInline
        preload="metadata"
        src={source.data}
        aria-label={`Screen clip: ${media.name}`}
        onError={() => setFailed(true)}
      />
    );
  return (
    <>
      <button
        type="button"
        className={styles.observationImage}
        aria-label={`View ${media.name} larger`}
        aria-haspopup="dialog"
        onClick={() => setViewing(true)}
      >
        <img
          src={source.data}
          crossOrigin={mediaCrossOrigin(source.data)}
          alt={`Image attached to this observation: ${media.name}`}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      </button>
      {viewing && (
        <ImageLightbox
          items={[{ src: source.data, alt: media.name, href: source.data, hrefLabel: "Open Original" }]}
          onClose={() => setViewing(false)}
        />
      )}
    </>
  );
}
