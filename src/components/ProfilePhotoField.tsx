import { useEffect, useId, useRef, useState } from "react";
import { services } from "../services";
import { Avatar } from "./ui";
import type { Profile } from "../domain/models";
import type { MediaAttachment } from "../domain/models";
import { useLocation } from "react-router-dom";
import { useUploadDestination, useUploads } from "../uploads/hooks";
import { uploadManager } from "../uploads/manager";
import { isLocalMockMode } from "../services/api";
import { useApp } from "../app/state";
import { ProfilePhotoEditor } from "./ProfilePhotoEditor";

const PENDING = ["Queued", "Uploading", "Processing"],
  FAILED = ["Failed", "Inspection Failed", "Review Required", "Threat Detected"];

export function ProfilePhotoField({
  profile,
  onChange,
  disabled = false,
  onUploading,
  error,
  actionLabel = "Upload Photo",
  removeLabel = "Remove Photo"
}: {
  profile: Profile;
  onChange: (id: string | null) => void;
  disabled?: boolean;
  onUploading?: (uploading: boolean) => void;
  error?: string;
  actionLabel?: string;
  removeLabel?: string;
}) {
  const [editing, setEditing] = useState(false),
    [saving, setSaving] = useState(false);
  const { application, data } = useApp(),
    profileId = data.session.profileId,
    fieldId = useId(),
    errorId = `${fieldId}-error`;
  const location = useLocation(),
    destination = `profile-photo:${profile.id}`;
  const supersedeUpload = useUploadDestination<MediaAttachment>(destination, media => {
    onChange(media.id);
  });
  useUploads();
  // The cropped photo uploads silently; report the latest one here instead of in the upload queue.
  const latest = profileId
    ? uploadManager.forDestination(application, profileId, destination).at(-1)
    : undefined;
  const processing = !!latest && !latest.consumed && PENDING.includes(latest.status);
  const failure =
    latest &&
    !latest.consumed &&
    (FAILED.includes(latest.status) || (latest.status === "Uploaded" && latest.error))
      ? latest.error || "Your photo could not be saved. Try again."
      : undefined;
  const busy = saving || processing;
  const alive = useRef(true),
    scope = useRef(`${application}:${profile.id}`),
    onUploadingRef = useRef(onUploading);
  scope.current = `${application}:${profile.id}`;
  onUploadingRef.current = onUploading;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      onUploadingRef.current?.(false);
    };
  }, []);
  useEffect(() => {
    setSaving(false);
    setEditing(false);
  }, [application, profile.id]);
  useEffect(() => {
    onUploadingRef.current?.(busy);
  }, [busy]);
  const save = async (file: File) => {
    const selectedScope = scope.current,
      current = () => alive.current && scope.current === selectedScope;
    setSaving(true);
    try {
      const media = await services.media.upload(file, {
        destination: {
          key: destination,
          label: "Profile Photo",
          href: location.pathname + location.search,
          replace: true,
          silent: true
        }
      });
      if (isLocalMockMode && current()) onChange(media.id);
      if (current()) setEditing(false);
    } finally {
      if (current()) setSaving(false);
    }
  };
  return (
    <div data-field="avatarMediaId" data-application={application} className="profile-photo-field">
      <Avatar person={profile} />
      <div className="profile-photo-copy">
        <span className="profile-photo-label">
          Profile Photo <span className="muted">(Optional)</span>
        </span>
        <button
          type="button"
          className="button subtle"
          disabled={disabled || busy}
          aria-haspopup="dialog"
          aria-describedby={error ? errorId : undefined}
          aria-invalid={!!error}
          onClick={() => setEditing(true)}
        >
          {actionLabel}
        </button>
      </div>
      {profile.avatarMediaId && (
        <button
          type="button"
          className="text-link"
          disabled={disabled || busy}
          onClick={() => {
            supersedeUpload();
            onChange(null);
          }}
        >
          {removeLabel}
        </button>
      )}
      {processing && !editing && <p role="status">Saving photo…</p>}
      {failure && (
        <p className="field-error" role="alert">
          {failure}
        </p>
      )}
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
      {editing && (
        <ProfilePhotoEditor
          onClose={() => {
            if (!saving) setEditing(false);
          }}
          onSave={save}
        />
      )}
    </div>
  );
}
