import { useEffect, useRef, useState } from "react";
import { services } from "../services";
import { Avatar, ErrorBox } from "./ui";
import type { Profile } from "../domain/models";

export function ProfilePhotoField({ profile, onChange, disabled = false, onUploading, error }: { profile: Profile; onChange: (id: string | null) => void; disabled?: boolean; onUploading?: (uploading: boolean) => void; error?: string }) {
  const [uploading, setUploading] = useState(false), [failure, setFailure] = useState<Error>();
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; onUploading?.(false); }; }, []);
  const upload = async (file?: File) => {
    if (!file || uploading) return;
    setUploading(true); onUploading?.(true); setFailure(undefined);
    try { const media = await services.media.upload(file); if (alive.current) onChange(media.id); }
    catch (cause) { if (alive.current) setFailure(cause instanceof Error ? cause : new Error("Your photo could not be uploaded. Try again.")); }
    finally { if (alive.current) { setUploading(false); onUploading?.(false); } }
  };
  return <div data-field="avatarMediaId" className="profile-photo-field">
    <Avatar person={profile} />
    <label>Profile Photo <span className="muted">(Optional)</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={disabled || uploading} aria-invalid={!!error} onChange={event => { void upload(event.target.files?.[0]); event.target.value = ""; }} /><small>PNG, JPEG, WebP, or GIF. Up to 10 MB.</small></label>
    {profile.avatarMediaId && <button type="button" className="text-link" disabled={disabled || uploading} onClick={() => onChange(null)}>Remove Uploaded Photo</button>}
    {uploading && <p role="status">Uploading photo…</p>}<ErrorBox error={failure} />{error && <p className="field-error">{error}</p>}
  </div>;
}
