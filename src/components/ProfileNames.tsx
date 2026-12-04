import { useEffect, useState } from "react";
import { useApp } from "../app/state";
import { authClient } from "../services/api";
import { Field } from "./ui/field";
export function ProfileNames({
  name,
  handle,
  onChange,
  errors = {}
}: {
  name: string;
  handle: string;
  onChange: (v: { name?: string; handle?: string }) => void;
  errors?: Record<string, string>;
}) {
  const { data } = useApp();
  const [check, setCheck] = useState<{
    query: string;
    name: boolean;
    handle: boolean;
  }>();
  const query = JSON.stringify([name, handle, data.session.profileId]);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (name.length > 80 || handle.length > 30) return;
      try {
        const result = await authClient.names(name, handle);
        if (active) setCheck({ query, ...result });
      } catch {
        if (active) setCheck(undefined);
      } // Final save remains authoritative if an advisory lookup fails.
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, name, handle, data.session.profileId]);
  const current = check?.query === query ? check : undefined;
  return (
    <div className="form-row">
      <Field
        name="name"
        label="Display Name"
        required
        hint="2–80 characters."
        error={
          errors.name ||
          (current?.name === false ? "That display name is already in use." : undefined)
        }
      >
        <input
          value={name}
          autoComplete="nickname"
          minLength={2}
          maxLength={80}
          required
          onChange={e => onChange({ name: e.target.value })}
        />
      </Field>
      <Field
        name="handle"
        label="Username"
        required
        hint="3–30 lowercase letters, numbers or underscores."
        error={
          errors.handle ||
          (current?.handle === false ? "That username is already in use." : undefined)
        }
      >
        <input
          value={handle}
          autoComplete="username"
          minLength={3}
          maxLength={30}
          pattern="[a-z0-9_]{3,30}"
          required
          onChange={e => onChange({ handle: e.target.value.toLowerCase() })}
        />
      </Field>
    </div>
  );
}
