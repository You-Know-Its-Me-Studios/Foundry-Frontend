import { useEffect, useId, useRef, useState } from "react";
import { services } from "../services";
import { Avatar, ErrorBox } from "./ui";
import type { Profile } from "../domain/models";
import type { MediaAttachment } from "../domain/models";
import { useLocation } from "react-router-dom";
import { useUploadDestination, useUploadPicker, uploadFiles } from "../uploads/hooks";
import { isLocalMockMode } from "../services/api";
import { useApp } from "../app/state";

export function ProfilePhotoField({ profile, onChange, disabled = false, onUploading, error, actionLabel = "Upload File(s)", removeLabel = "Remove Uploaded Photo" }: { profile: Profile; onChange: (id: string | null) => void; disabled?: boolean; onUploading?: (uploading: boolean) => void; error?: string; actionLabel?: string; removeLabel?: string }) {
  const [uploading, setUploading] = useState(false), [failure, setFailure] = useState<Error>();
  const { application } = useApp(), fieldId = useId(), hintId = `${fieldId}-hint`, errorId = `${fieldId}-error`;
  const openPicker = useUploadPicker(), location = useLocation(), destination = `profile-photo:${profile.id}`;
  const supersedeUpload = useUploadDestination<MediaAttachment>(destination, media => { onChange(media.id); });
  const alive = useRef(true), scope = useRef(`${application}:${profile.id}`); scope.current = `${application}:${profile.id}`;
  useEffect(() => { alive.current = true; return () => { alive.current = false; onUploading?.(false); }; }, []);
  useEffect(() => { setUploading(false); setFailure(undefined); onUploading?.(false); }, [application, profile.id]);
  const upload = async (files: File[]) => {
    if (!files.length || uploading) return;
    const selectedScope = scope.current, current = () => alive.current && scope.current === selectedScope;
    setUploading(true); onUploading?.(true); setFailure(undefined);
    try {
      await uploadFiles(files, async (file, index) => {
        const media = await services.media.upload(file, { destination: index === 0 ? { key: destination, label: "Profile Photo", href: location.pathname + location.search, replace: true } : { key: "my-files:root", label: "My Files", href: application === "alloy" ? "/alloy/files" : "/workspace/files" } });
        if (isLocalMockMode && index === 0 && current()) onChange(media.id);
      });
    }
    catch (cause) { if (current()) setFailure(cause instanceof Error ? cause : new Error("Your photo could not be uploaded. Try again.")); throw cause; }
    finally { if (current()) { setUploading(false); onUploading?.(false); } }
  };
  return <div data-field="avatarMediaId" data-application={application} className="profile-photo-field">
    <Avatar person={profile} />
    <div className="profile-photo-copy"><span className="profile-photo-label">Profile Photo <span className="muted">(Optional)</span></span><button type="button" className="button subtle" disabled={disabled || uploading} aria-label="Upload Profile Photo" aria-describedby={[hintId, error && errorId].filter(Boolean).join(" ")} aria-invalid={!!error} onClick={() => openPicker({ destination: "Profile Photo", accept: "image/png,image/jpeg,image/webp,image/gif", hint: "The first file becomes your profile photo; additional files are saved in My Files. PNG, JPEG, WebP, or GIF. Up to 10 MB each.", choose: upload })}>{actionLabel}</button><small id={hintId}>The first file becomes your profile photo; additional files are saved in My Files. PNG, JPEG, WebP, or GIF. Up to 10 MB each.</small></div>
    {profile.avatarMediaId && <button type="button" className="text-link" disabled={disabled || uploading} onClick={() => { supersedeUpload(); onChange(null); }}>{removeLabel}</button>}
    {uploading && <p role="status">Uploading files…</p>}<ErrorBox error={failure} />{error && <p id={errorId} className="field-error">{error}</p>}
  </div>;
}
